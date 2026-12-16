import {
  AUDIT_ACTIONS,
  CURRENT_EMPLOYEE_STATUSES,
  ERROR_CODES,
  TEAM_REQUIRED_MESSAGE,
  isCurrentEmployee,
  roleRequiresTeam,
  todayIn,
  type AccountLinkPurpose,
  type AccountLinkResultDto,
  type AdminSetPasswordData,
  type CreateEmployeeData,
  type EmployeeDto,
  type EmployeeListQuery,
  type EmployeeStatus,
  type Role,
  type UpdateEmployeeData,
} from '@matz/shared';
import type { ClientSession, QueryFilter } from 'mongoose';
import type { AuthContext } from '../utils/auth-context.js';
import { isDuplicateKeyError } from '../database/errors.js';
import { LOCK_KEYS, lockKey } from '../database/locks.js';
import { LIST_COLLATION, mapPage, paginate, toSort, type Page } from '../database/pagination.js';
import { containsText } from '../database/query.js';
import { withTransaction } from '../database/transaction.js';
import { Errors } from '../utils/errors.js';
import type { Clock } from '../utils/clock.js';
import type { PasswordHasher } from '../utils/password-hasher.js';
import type { AuditService } from './audit.service.js';
import type { AccountLinkService } from './account-link.service.js';
import type { SessionService } from './session.service.js';
import { TeamModel } from '../models/team.model.js';
import type { TeamsService } from './teams.service.js';
import { EmployeeModel, type Employee, type EmployeeDocument } from '../models/employee.model.js';
import { toEmployeeDto, type PopulatedTeam } from '../utils/employee.presenter.js';

export interface EmployeesServiceDependencies {
  teams: TeamsService;
  accountLinks: AccountLinkService;
  sessions: SessionService;
  audit: AuditService;
  clock: Clock;
  companyTimezone: string;
  passwordHasher: PasswordHasher;
}

/** The fields kept unique, and which box to show the clash next to (DEC-082 adds CNIC). */
const UNIQUE_FIELDS = ['email', 'cnic'] as const;

/** A clash on a unique field becomes a 409 beside that field; anything else passes through. */
async function mapEmployeeDuplicate<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    const keys = Object.keys((error as { keyPattern?: object }).keyPattern ?? {});
    const field = UNIQUE_FIELDS.find((name) => keys.includes(name)) ?? 'email';
    throw Errors.conflict([
      {
        field,
        message: field === 'cnic' ? 'Another employee already has this CNIC' : 'Already in use',
      },
    ]);
  }
}

export interface CreatedEmployee {
  employee: EmployeeDto;
  invitation: AccountLinkResultDto;
}

/** The fields whose changes are audited (D11). */
interface AuditedState {
  role: Role;
  teamId: string | null;
  status: EmployeeStatus;
}

/** Manage Employees (ADM04–ADM08) with the D20 and D21 rules. */
export class EmployeesService {
  constructor(private readonly deps: EmployeesServiceDependencies) {}

  async list(query: EmployeeListQuery): Promise<Page<EmployeeDto>> {
    const filter: QueryFilter<Employee> = {};
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.teamId) filter.teamId = query.teamId;
    if (query.q) filter.$or = [{ name: containsText(query.q) }, { email: containsText(query.q) }];

    const page = await paginate(query, {
      count: () => EmployeeModel.countDocuments(filter),
      fetch: (skip, limit) =>
        EmployeeModel.find(filter)
          .select('+passwordHash')
          .populate<{ teamId: PopulatedTeam | null }>('teamId', 'name')
          .sort(toSort(query.sort, 'name'))
          .collation(LIST_COLLATION)
          .skip(skip)
          .limit(limit)
          .lean(),
    });
    return mapPage(page, toEmployeeDto);
  }

  async get(id: string): Promise<EmployeeDto> {
    const employee = await EmployeeModel.findById(id)
      .select('+passwordHash')
      .populate<{ teamId: PopulatedTeam | null }>('teamId', 'name')
      .lean();
    if (!employee) throw Errors.notFound();
    return toEmployeeDto(employee);
  }

  /** ADM05: creates the employee and emails an invitation to set their own password (D06). */
  async create(input: CreateEmployeeData): Promise<CreatedEmployee> {
    const { employee, token } = await withTransaction(async (session) => {
      if (input.teamId) await this.deps.teams.assertActive(input.teamId, { session, lock: true });
      const [created] = await mapEmployeeDuplicate(
        EmployeeModel.create(
          [
            {
              ...input,
              joinedAt: input.joinedAt ?? todayIn(this.deps.companyTimezone, this.deps.clock.now()),
              passwordHash: null,
            },
          ],
          { session },
        ),
      );
      if (!created) throw new Error('Employee was not created');
      const token = await this.deps.accountLinks.issue(created._id, 'invite', session);
      return { employee: created, token };
    });

    const emailSent = await this.deps.accountLinks.deliver(employee, 'invite', token);
    return { employee: await this.get(employee.id), invitation: { purpose: 'invite', emailSent } };
  }

  /** ADM06 and ADM07: edits details, role, team and status, applying D20/D21 and auditing (D11). */
  async update(actor: AuthContext, id: string, changes: UpdateEmployeeData): Promise<EmployeeDto> {
    await withTransaction(async (session) => {
      const employee = await EmployeeModel.findById(id).session(session);
      if (!employee) throw Errors.notFound();

      const before = auditedState(employee);
      const after: AuditedState = {
        role: changes.role ?? before.role,
        teamId: changes.teamId !== undefined ? changes.teamId : before.teamId,
        status: changes.status ?? before.status,
      };

      await this.checkRules(actor, id, before, after, session);

      employee.set(changes);
      await mapEmployeeDuplicate(employee.save({ session }));

      if (after.status === 'deactivated' && before.status !== 'deactivated') {
        await this.deps.sessions.endAllFor(employee._id, session);
      }
      await this.recordChanges(actor, id, before, after, session);
    });
    return this.get(id);
  }

  /** ADM08: emails a reset link, or re-sends the invitation if no password has been set yet. */
  async sendPasswordLink(actor: AuthContext, id: string): Promise<AccountLinkResultDto> {
    const { employee, purpose, token } = await withTransaction(async (session) => {
      const employee = await EmployeeModel.findById(id).select('+passwordHash').session(session);
      if (!employee) throw Errors.notFound();
      if (!isCurrentEmployee(employee.status)) {
        throw Errors.rule(
          ERROR_CODES.EMPLOYEE_DEACTIVATED,
          'Reactivate this employee before sending a password link.',
        );
      }
      const purpose: AccountLinkPurpose = employee.passwordHash ? 'reset' : 'invite';
      const token = await this.deps.accountLinks.issue(employee._id, purpose, session);
      await this.deps.audit.record(
        {
          actorId: actor.employeeId,
          action:
            purpose === 'reset'
              ? AUDIT_ACTIONS.EMPLOYEE_PASSWORD_RESET_SENT
              : AUDIT_ACTIONS.EMPLOYEE_INVITATION_RESENT,
          target: { type: 'employee', id },
          before: {},
          after: { purpose },
        },
        session,
      );
      return { employee, purpose, token };
    });

    const emailSent = await this.deps.accountLinks.deliver(employee, purpose, token);
    return { purpose, emailSent };
  }

  /**
   * DEC-082: the Admin gives someone a new password directly, for when an emailed link will not
   * do. They are signed out everywhere, and the change is audited; the password itself is not.
   */
  async setPassword(actor: AuthContext, id: string, input: AdminSetPasswordData): Promise<void> {
    const passwordHash = await this.deps.passwordHasher.hash(input.password);
    await withTransaction(async (session) => {
      const employee = await EmployeeModel.findById(id).session(session);
      if (!employee) throw Errors.notFound();
      if (!isCurrentEmployee(employee.status)) {
        throw Errors.rule(
          ERROR_CODES.EMPLOYEE_DEACTIVATED,
          'Reactivate this employee before setting a password.',
        );
      }
      await EmployeeModel.updateOne({ _id: id }, { passwordHash }, { session });
      await this.deps.sessions.endAllFor(employee._id, session);
      await this.deps.audit.record(
        {
          actorId: actor.employeeId,
          action: AUDIT_ACTIONS.EMPLOYEE_PASSWORD_SET,
          target: { type: 'employee', id },
          before: {},
          after: { signedOutEverywhere: true },
        },
        session,
      );
    });
  }

  private async checkRules(
    actor: AuthContext,
    id: string,
    before: AuditedState,
    after: AuditedState,
    session: ClientSession,
  ): Promise<void> {
    // D20: employees and Team Leads belong to a team.
    if (roleRequiresTeam(after.role) && !after.teamId) {
      throw Errors.invalidField('teamId', TEAM_REQUIRED_MESSAGE);
    }

    // D21: active members need an active team. Checked when joining a team or coming back.
    const joinsTeam =
      after.teamId !== null &&
      isCurrentEmployee(after.status) &&
      (after.teamId !== before.teamId || !isCurrentEmployee(before.status));
    if (joinsTeam && after.teamId) {
      await this.deps.teams.assertActive(after.teamId, { session, lock: true });
    }

    const deactivates = !isCurrentEmployee(after.status) && isCurrentEmployee(before.status);
    if (deactivates && id === actor.employeeId) {
      throw Errors.rule(
        ERROR_CODES.CANNOT_DEACTIVATE_SELF,
        'You cannot deactivate your own account.',
      );
    }

    const wasActiveAdmin = before.role === 'admin' && isCurrentEmployee(before.status);
    const staysActiveAdmin = after.role === 'admin' && isCurrentEmployee(after.status);
    if (wasActiveAdmin && !staysActiveAdmin) await this.assertAnotherActiveAdmin(id, session);
  }

  /** D21: the last active Admin cannot be demoted or deactivated. */
  private async assertAnotherActiveAdmin(
    excludingId: string,
    session: ClientSession,
  ): Promise<void> {
    await lockKey(LOCK_KEYS.admins, session);
    const otherAdmins = await EmployeeModel.countDocuments({
      _id: { $ne: excludingId },
      role: 'admin',
      status: { $in: CURRENT_EMPLOYEE_STATUSES },
    }).session(session);
    if (otherAdmins === 0) {
      throw Errors.rule(
        ERROR_CODES.LAST_ADMIN,
        'At least one active Admin must remain. Make someone else an Admin first.',
      );
    }
  }

  private async recordChanges(
    actor: AuthContext,
    id: string,
    before: AuditedState,
    after: AuditedState,
    session: ClientSession,
  ): Promise<void> {
    const record = (
      action: (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS],
      from: object,
      to: object,
    ) =>
      this.deps.audit.record(
        {
          actorId: actor.employeeId,
          action,
          target: { type: 'employee', id },
          before: { ...from },
          after: { ...to },
        },
        session,
      );

    if (before.role !== after.role) {
      await record(
        AUDIT_ACTIONS.EMPLOYEE_ROLE_CHANGED,
        { role: before.role },
        { role: after.role },
      );
    }
    if (before.teamId !== after.teamId) {
      const names = await teamNames([before.teamId, after.teamId], session);
      await record(
        AUDIT_ACTIONS.EMPLOYEE_TEAM_CHANGED,
        { teamId: before.teamId, teamName: names.get(before.teamId ?? '') ?? null },
        { teamId: after.teamId, teamName: names.get(after.teamId ?? '') ?? null },
      );
    }
    if (before.status !== after.status) {
      if (!isCurrentEmployee(after.status)) {
        await record(
          AUDIT_ACTIONS.EMPLOYEE_DEACTIVATED,
          { status: before.status },
          { status: after.status },
        );
      } else if (!isCurrentEmployee(before.status)) {
        await record(
          AUDIT_ACTIONS.EMPLOYEE_REACTIVATED,
          { status: before.status },
          { status: after.status },
        );
      }
    }
  }
}

function auditedState(employee: EmployeeDocument): AuditedState {
  return {
    role: employee.role,
    teamId: employee.teamId?.toString() ?? null,
    status: employee.status,
  };
}

async function teamNames(
  ids: (string | null)[],
  session: ClientSession,
): Promise<Map<string, string>> {
  const present = ids.filter((id): id is string => id !== null);
  const teams = await TeamModel.find({ _id: { $in: present } })
    .select('name')
    .session(session)
    .lean();
  return new Map(teams.map((team) => [team._id.toString(), team.name]));
}
