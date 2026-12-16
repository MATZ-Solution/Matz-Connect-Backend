import {
  AUDIT_ACTIONS,
  ENTRY_POLICY,
  LEAVE_POLICY,
  ERROR_CODES,
  OPEN_PROJECT_STATUSES,
  durationMinutes,
  formatDuration,
  entryTypesFor,
  isProjectOpen,
  minutesToHours,
  todayIn,
  type CalendarDate,
  type EntityRef,
  type EntryData,
  type EntryFiltersDto,
  type EntryListQuery,
  type EntryOptionsDto,
  type EntryType,
  type EntryWarning,
  type LogEntryDto,
  type Role,
  type TeamEntryListQuery,
} from '@matz/shared';
import { Types, type ClientSession, type QueryFilter } from 'mongoose';
import type { AuthContext } from '../utils/auth-context.js';
import { LOCK_KEYS, lockKey } from '../database/locks.js';
import { LIST_COLLATION, mapPage, paginate, type Page } from '../database/pagination.js';
import { withTransaction } from '../database/transaction.js';
import { Errors } from '../utils/errors.js';
import { requireTeamScope } from '../utils/team-scope.js';
import type { Clock } from '../utils/clock.js';
import type { AuditService } from './audit.service.js';
import { EmployeeModel } from '../models/employee.model.js';
import { EntryCategoryModel } from '../models/entry-category.model.js';
import type { PopulatedTeam } from '../utils/employee.presenter.js';
import { ProjectModel } from '../models/project.model.js';
import { SkillModel } from '../models/skill.model.js';
import { TeamModel } from '../models/team.model.js';
import { ENTRY_REFERENCES, toLogEntryDto, type EntryWithRefs } from '../utils/entry.presenter.js';
import { LogEntryModel, type LogEntry } from '../models/log-entry.model.js';

export const ENTRY_LOCKED_MESSAGE =
  'Entries can only be changed on the day they were logged. Ask an Admin to correct it.';

export interface SavedEntry {
  entry: LogEntryDto;
  dayTotalHours: number;
  warnings: EntryWarning[];
}

/** Whose entries a message talks about: the caller's own, or someone else's (Admin corrections). */
type Owner = 'own' | 'other';

/** Which entries a list may return, applied in the database query itself (Section 8). */
interface EntryScope {
  employeeId: string;
  /** D01: limits a team's view to entries logged in that team. */
  teamId?: string;
}

const byName = new Intl.Collator('en', { sensitivity: 'base' }).compare;

/**
 * Log entries: each employee's own daily log (Phase 2), a Team Lead's read-only view of their
 * members (TL04), and Admin viewing and correction of anyone's entries (ADM04, ADM12).
 */
export class EntriesService {
  constructor(
    private readonly clock: Clock,
    private readonly companyTimezone: string,
    private readonly audit: AuditService,
  ) {}

  /** EMP13, EMP14: the caller's own entries; editable while still on the day they were logged. */
  listOwn(auth: AuthContext, query: EntryListQuery): Promise<Page<LogEntryDto>> {
    return this.list({ employeeId: auth.employeeId }, query, (entry) => this.isEditable(entry));
  }

  /**
   * TL04: a current member's entries logged in the viewer's team (D01), read-only. Team Leads get
   * their own team; Admins name the team they are viewing (D20).
   */
  async listForTeamMember(
    auth: AuthContext,
    memberId: string,
    query: TeamEntryListQuery,
  ): Promise<Page<LogEntryDto>> {
    const teamId = requireTeamScope(auth, query.teamId);
    if (!(await EmployeeModel.exists({ _id: memberId, teamId }))) {
      throw Errors.notFound();
    }
    return this.list({ employeeId: memberId, teamId }, query, () => false);
  }

  /** ADM04: any employee's full history; Admins may correct any of it (D10). */
  async listForEmployee(employeeId: string, query: EntryListQuery): Promise<Page<LogEntryDto>> {
    if (!(await EmployeeModel.exists({ _id: employeeId }))) throw Errors.notFound();
    return this.list({ employeeId }, query, () => true);
  }

  /** EMP06: the entry always belongs to the caller, with their current team recorded (D01). */
  async createOwn(auth: AuthContext, input: EntryData): Promise<SavedEntry> {
    const { id, dayMinutes } = await withTransaction(async (session) => {
      this.assertNotFuture(input.date);
      this.assertToday(input.date);
      assertTypeAllowed(auth.role, input.entryType, null);
      await assertReferencesOpen(input, null, auth, session);
      await this.assertNoOverlap(auth.employeeId, input, null, session, 'own');
      const [created] = await LogEntryModel.create(
        [{ ...storedFields(input), employeeId: auth.employeeId, teamId: auth.teamId }],
        { session },
      );
      if (!created) throw new Error('Entry was not created');
      return {
        id: created._id,
        dayMinutes: await dayMinutesOf(auth.employeeId, input.date, session),
      };
    });
    return this.saved(auth.employeeId, id, dayMinutes, 'own', (entry) => this.isEditable(entry));
  }

  /** EMP15: replaces an own entry on the day it was logged, re-running every check (EMP17). */
  async replaceOwn(auth: AuthContext, id: string, input: EntryData): Promise<SavedEntry> {
    const { dayMinutes } = await withTransaction(async (session) => {
      const entry = await LogEntryModel.findOne({ _id: id, employeeId: auth.employeeId }).session(
        session,
      );
      if (!entry) throw Errors.notFound();
      this.assertEditable(entry);
      this.assertNotFuture(input.date);
      this.assertToday(input.date);
      assertTypeAllowed(auth.role, input.entryType, entry.entryType);
      await assertReferencesOpen(input, entry, auth, session);
      await this.assertNoOverlap(auth.employeeId, input, entry._id, session, 'own');
      entry.set(storedFields(input));
      await entry.save({ session });
      return { dayMinutes: await dayMinutesOf(auth.employeeId, input.date, session) };
    });
    return this.saved(auth.employeeId, id, dayMinutes, 'own', (entry) => this.isEditable(entry));
  }

  async deleteOwn(auth: AuthContext, id: string): Promise<void> {
    const entry = await LogEntryModel.findOne({ _id: id, employeeId: auth.employeeId })
      .select('createdAt')
      .lean();
    if (!entry) throw Errors.notFound();
    this.assertEditable(entry);
    await LogEntryModel.deleteOne({ _id: id, employeeId: auth.employeeId });
  }

  /**
   * ADM12, D10: an Admin corrects any entry, including locked ones and ones older than the
   * logging window. Hours are recalculated and the D03 checks apply; the change is audited (D11).
   */
  async correct(
    actor: AuthContext,
    employeeId: string,
    entryId: string,
    input: EntryData,
  ): Promise<SavedEntry> {
    const { dayMinutes } = await withTransaction(async (session) => {
      const entry = await LogEntryModel.findOne({ _id: entryId, employeeId }).session(session);
      if (!entry) throw Errors.notFound();
      this.assertNotFuture(input.date);
      // The type must be one its owner may log, not the Admin's own (DEC-031).
      const owner = await EmployeeModel.findById(employeeId).select('role').session(session).lean();
      assertTypeAllowed(owner?.role ?? 'employee', input.entryType, entry.entryType);
      // An Admin's correction keeps the entry in the team it was logged under (D01).
      await assertReferencesOpen(
        input,
        entry,
        { employeeId, teamId: entry.teamId?.toString() ?? null },
        session,
      );
      await this.assertNoOverlap(employeeId, input, entry._id, session, 'other');

      const before = await auditSnapshot(entry.toObject(), session);
      entry.set(storedFields(input));
      await entry.save({ session });
      const after = await auditSnapshot(entry.toObject(), session);

      const changes = changedFields(before, after);
      if (changes) {
        await this.audit.record(
          {
            actorId: actor.employeeId,
            action: AUDIT_ACTIONS.ENTRY_CORRECTED,
            target: { type: 'entry', id: entryId },
            ...changes,
            targetLabel: await entryLabel(employeeId, after, session),
          },
          session,
        );
      }
      return { dayMinutes: await dayMinutesOf(employeeId, input.date, session) };
    });
    return this.saved(employeeId, entryId, dayMinutes, 'other', () => true);
  }

  /** ADM12, D11: an Admin removes any entry; what was removed is recorded. */
  async removeAsAdmin(actor: AuthContext, employeeId: string, entryId: string): Promise<void> {
    await withTransaction(async (session) => {
      const entry = await LogEntryModel.findOne({ _id: entryId, employeeId })
        .session(session)
        .lean();
      if (!entry) throw Errors.notFound();
      const before = await auditSnapshot(entry, session);
      await LogEntryModel.deleteOne({ _id: entryId }, { session });
      await this.audit.record(
        {
          actorId: actor.employeeId,
          action: AUDIT_ACTIONS.ENTRY_DELETED,
          target: { type: 'entry', id: entryId },
          before,
          after: null,
          targetLabel: await entryLabel(employeeId, before, session),
        },
        session,
      );
    });
  }

  /** EMP14: projects and skills that appear in the caller's own entries. */
  async ownFilters(auth: AuthContext): Promise<EntryFiltersDto> {
    const own = { employeeId: auth.employeeId };
    const [projectIds, skillIds] = await Promise.all([
      LogEntryModel.distinct('projectId', { ...own, projectId: { $ne: null } }),
      LogEntryModel.distinct('skillId', { ...own, skillId: { $ne: null } }),
    ]);
    const [projects, skills] = await Promise.all([
      ProjectModel.find({ _id: { $in: projectIds } })
        .select('name')
        .sort({ name: 1 })
        .collation(LIST_COLLATION)
        .lean(),
      SkillModel.find({ _id: { $in: skillIds } })
        .select('name')
        .sort({ name: 1 })
        .collation(LIST_COLLATION)
        .lean(),
    ]);
    return { projects: projects.map(toEntityRef), skills: skills.map(toEntityRef) };
  }

  /**
   * EMP07, EMP08: the open projects and active skills (D14) the New Entry form offers, read live
   * so roster changes show at once (Section 6). A member of a team sees only their own team's
   * projects, as a company keeps other teams' work private (DEC-028, which replaces D18); a person
   * with no team, such as the Admin, sees every team's. Skills are their own and the company's.
   */
  async entryOptions(auth: AuthContext): Promise<EntryOptionsDto> {
    const [projects, skills, teams, categories] = await Promise.all([
      ProjectModel.find({
        status: { $in: [...OPEN_PROJECT_STATUSES] },
        ...(auth.teamId && { teamId: auth.teamId }),
      })
        .select('name teamId')
        .populate<{ teamId: PopulatedTeam }>('teamId', 'name')
        .lean(),
      // DEC-068: a person is offered their own skills and the company's.
      SkillModel.find({ status: 'active', ownerId: { $in: [auth.employeeId, null] } })
        .select('name category')
        .sort({ category: 1, name: 1 })
        .collation(LIST_COLLATION)
        .lean(),
      // DEC-031: only the Admin logs time talking with a team.
      auth.role === 'admin'
        ? TeamModel.find({ status: 'active' })
            .select('name')
            .sort({ name: 1 })
            .collation(LIST_COLLATION)
            .lean()
        : [],
      // DEC-040: the Admin's own categories.
      auth.role === 'admin'
        ? EntryCategoryModel.find({ status: 'active' })
            .select('name')
            .sort({ name: 1 })
            .collation(LIST_COLLATION)
            .lean()
        : [],
    ]);

    const projectOptions = projects
      .map((project) => ({
        id: project._id.toString(),
        name: project.name,
        team: { id: project.teamId._id.toString(), name: project.teamId.name },
        ownTeam: project.teamId._id.toString() === auth.teamId,
      }))
      .sort(
        (a, b) =>
          Number(b.ownTeam) - Number(a.ownTeam) ||
          byName(a.team.name, b.team.name) ||
          byName(a.name, b.name),
      );

    return {
      projects: projectOptions,
      skills: skills.map((skill) => ({ ...toEntityRef(skill), category: skill.category })),
      teams: teams.map(toEntityRef),
      categories: categories.map(toEntityRef),
    };
  }

  private async list(
    scope: EntryScope,
    query: EntryListQuery,
    canEdit: (entry: { createdAt: Date }) => boolean,
  ): Promise<Page<LogEntryDto>> {
    const filter: QueryFilter<LogEntry> = { employeeId: scope.employeeId };
    if (scope.teamId) filter.teamId = scope.teamId;
    if (query.from || query.to) {
      filter.date = {
        ...(query.from && { $gte: query.from }),
        ...(query.to && { $lte: query.to }),
      };
    }
    if (query.projectId) filter.projectId = query.projectId;
    if (query.skillId) filter.skillId = query.skillId;
    const direction = query.sort === 'date' ? 1 : -1;

    const page = await paginate(query, {
      count: () => LogEntryModel.countDocuments(filter),
      fetch: (skip, limit) =>
        LogEntryModel.find(filter)
          .populate<Pick<EntryWithRefs, 'projectId' | 'skillId' | 'withTeamId' | 'categoryId'>>(
            ENTRY_REFERENCES,
          )
          .sort({ date: direction, startTime: direction, _id: 1 })
          .skip(skip)
          .limit(limit)
          .lean(),
    });
    return mapPage(page, (entry) => toLogEntryDto(entry, canEdit(entry)));
  }

  private async saved(
    employeeId: string,
    id: Types.ObjectId | string,
    dayMinutes: number,
    owner: Owner,
    canEdit: (entry: { createdAt: Date }) => boolean,
  ): Promise<SavedEntry> {
    const entry = await LogEntryModel.findOne({ _id: id, employeeId })
      .populate<Pick<EntryWithRefs, 'projectId' | 'skillId' | 'withTeamId' | 'categoryId'>>(
        ENTRY_REFERENCES,
      )
      .lean();
    if (!entry) throw Errors.notFound();
    const dayTotalHours = minutesToHours(dayMinutes);
    const limit = ENTRY_POLICY.dailyHoursWarning;
    // D03: over the daily limit the entry is still saved, with a warning.
    const warnings: EntryWarning[] =
      dayMinutes > limit * 60
        ? [
            {
              code: 'DAILY_HOURS_OVER_LIMIT',
              message: `${owner === 'own' ? 'Your' : 'Their'} total for this day is now ${formatDuration(dayMinutes)}, more than ${formatDuration(limit * 60)}.`,
            },
          ]
        : [];
    return { entry: toLogEntryDto(entry, canEdit(entry)), dayTotalHours, warnings };
  }

  private today(): CalendarDate {
    return todayIn(this.companyTimezone, this.clock.now());
  }

  /** EMP15: editable only on the calendar day it was logged, in the company timezone (D05). */
  private isEditable(entry: { createdAt: Date }): boolean {
    return todayIn(this.companyTimezone, entry.createdAt) === this.today();
  }

  private assertEditable(entry: { createdAt: Date }): void {
    if (!this.isEditable(entry)) throw Errors.rule(ERROR_CODES.ENTRY_LOCKED, ENTRY_LOCKED_MESSAGE);
  }

  /** D04: never in the future, for anyone. */
  private assertNotFuture(date: CalendarDate): void {
    if (date > this.today())
      throw Errors.invalidField('date', "Entries can't be dated in the future.");
  }

  /**
   * DEC-030 (replaces D04's seven days): an employee logs for today only, so the day's record is
   * made on the day. Another past date needs an Admin's correction (D10), which skips this.
   */
  private assertToday(date: CalendarDate): void {
    if (date !== this.today()) {
      throw Errors.invalidField(
        'date',
        'You can only log entries for today. Ask an Admin to add or correct other days.',
      );
    }
  }

  /** D03: no two entries of one employee may share time on the same date. */
  private async assertNoOverlap(
    employeeId: string,
    input: EntryData,
    excludeId: Types.ObjectId | null,
    session: ClientSession,
    owner: Owner,
  ): Promise<void> {
    // Serialises simultaneous saves for the same day, so both cannot pass the check.
    await lockKey(LOCK_KEYS.entryDay(employeeId, input.date), session);
    const others = {
      employeeId,
      date: input.date,
      ...(excludeId && { _id: { $ne: excludeId } }),
    };
    // DEC-083: leave covers whole days and has no real times, so it is one per day and does not
    // clash with timed entries.
    if (input.entryType === 'leave_off') {
      const leave = await LogEntryModel.exists({ ...others, entryType: 'leave_off' }).session(
        session,
      );
      if (leave) {
        throw Errors.invalidField(
          'days',
          `${owner === 'own' ? 'You have' : 'They have'} already logged leave for this day.`,
        );
      }
      return;
    }
    const clash = await LogEntryModel.findOne({
      ...others,
      entryType: { $ne: 'leave_off' },
      startTime: { $lt: input.endTime },
      endTime: { $gt: input.startTime },
    })
      .select('startTime endTime')
      .session(session)
      .lean();
    if (clash) {
      throw Errors.invalidField(
        'startTime',
        `Overlaps ${owner === 'own' ? 'your' : 'their'} ${clash.startTime}–${clash.endTime} entry.`,
      );
    }
  }
}

function storedFields(input: EntryData) {
  return {
    date: input.date,
    entryType: input.entryType,
    projectId: input.projectId,
    skillId: input.skillId,
    withTeamId: input.withTeamId,
    categoryId: input.categoryId,
    description: input.description,
    startTime: input.startTime,
    endTime: input.endTime,
    // DEC-083: a day of leave counts as a working day's hours in the leave figures.
    minutes:
      input.entryType === 'leave_off'
        ? (input.days ?? 1) * LEAVE_POLICY.dayHours * 60
        : durationMinutes(input.startTime, input.endTime),
    days: input.days,
    status: input.status,
    notes: input.notes,
  };
}

/**
 * D14: new choices must be an open project or an active skill. An edit may keep the project or
 * skill the entry already had, even if it has closed since.
 *
 * DEC-028: for someone in a team, a new project must also be one of that team's, whatever the
 * browser sends; `teamId` is null for a person with no team, who may use any team's.
 *
 * DEC-032: a new skill must be one of the entry owner's own, whatever the browser sends.
 */
async function assertReferencesOpen(
  input: EntryData,
  existing: Pick<LogEntry, 'projectId' | 'skillId' | 'withTeamId' | 'categoryId'> | null,
  owner: { employeeId: string; teamId: string | null },
  session: ClientSession,
): Promise<void> {
  const { teamId } = owner;
  if (input.projectId && input.projectId !== existing?.projectId?.toString()) {
    const project = await ProjectModel.findById(input.projectId)
      .select('status teamId')
      .session(session)
      .lean();
    if (!project || !isProjectOpen(project.status)) {
      throw Errors.invalidField('projectId', 'Choose a project that is open for time entries');
    }
    if (teamId && project.teamId.toString() !== teamId) {
      throw Errors.invalidField('projectId', 'Choose a project that belongs to your team');
    }
  }
  if (input.skillId && input.skillId !== existing?.skillId?.toString()) {
    const skill = await SkillModel.findById(input.skillId)
      .select('status ownerId')
      .session(session)
      .lean();
    // DEC-068: a company skill has no owner; anyone else's own skill is refused.
    const theirs = skill?.ownerId && skill.ownerId.toString() !== owner.employeeId;
    if (skill?.status !== 'active' || theirs) {
      throw Errors.invalidField('skillId', 'Choose one of your active skills');
    }
  }
  if (input.withTeamId && input.withTeamId !== existing?.withTeamId?.toString()) {
    const team = await TeamModel.findById(input.withTeamId)
      .select('status')
      .session(session)
      .lean();
    if (team?.status !== 'active') throw Errors.invalidField('withTeamId', 'Choose an active team');
  }
  if (input.categoryId && input.categoryId !== existing?.categoryId?.toString()) {
    const category = await EntryCategoryModel.findById(input.categoryId)
      .select('status')
      .session(session)
      .lean();
    if (category?.status !== 'active') {
      throw Errors.invalidField('categoryId', 'Choose a category that is still in the list');
    }
  }
}

/**
 * DEC-031: the Admin logs only Talked with a team and Other; everyone else the six employee types.
 * Enforced here because the browser's choice of types is only a convenience. An entry may keep
 * the type it already has, so an old entry can still be edited.
 */
function assertTypeAllowed(role: Role, type: EntryType, current: EntryType | null): void {
  if (type !== current && !entryTypesFor(role).includes(type)) {
    throw Errors.invalidField('entryType', 'That entry type is not available to you.');
  }
}

async function dayMinutesOf(
  employeeId: string,
  date: CalendarDate,
  session: ClientSession,
): Promise<number> {
  const [total] = await LogEntryModel.aggregate<{ minutes: number }>([
    // Leave is not worked time, so it never counts towards the daily-hours warning (D17).
    {
      $match: { employeeId: new Types.ObjectId(employeeId), date, entryType: { $ne: 'leave_off' } },
    },
    { $group: { _id: null, minutes: { $sum: '$minutes' } } },
  ]).session(session);
  return total?.minutes ?? 0;
}

type EntrySnapshot = Record<string, string | number | null>;

/** How an entry reads in the audit log: names rather than ids, and hours (D11). */
async function auditSnapshot(entry: LogEntry, session: ClientSession): Promise<EntrySnapshot> {
  const [project, skill, withTeam, category] = await Promise.all([
    entry.projectId
      ? ProjectModel.findById(entry.projectId).select('name').session(session).lean()
      : null,
    entry.skillId
      ? SkillModel.findById(entry.skillId).select('name').session(session).lean()
      : null,
    entry.withTeamId
      ? TeamModel.findById(entry.withTeamId).select('name').session(session).lean()
      : null,
    entry.categoryId
      ? EntryCategoryModel.findById(entry.categoryId).select('name').session(session).lean()
      : null,
  ]);
  return {
    date: entry.date,
    entryType: entry.entryType,
    project: project?.name ?? null,
    skill: skill?.name ?? null,
    withTeam: withTeam?.name ?? null,
    category: category?.name ?? null,
    description: entry.description,
    startTime: entry.startTime,
    endTime: entry.endTime,
    hours: minutesToHours(entry.minutes),
    status: entry.status,
    notes: entry.notes,
  };
}

/** Only the fields that changed, before and after (D11); null when nothing changed. */
function changedFields(
  before: EntrySnapshot,
  after: EntrySnapshot,
): { before: EntrySnapshot; after: EntrySnapshot } | null {
  const keys = Object.keys(after).filter((key) => before[key] !== after[key]);
  if (keys.length === 0) return null;
  return {
    before: Object.fromEntries(keys.map((key) => [key, before[key] ?? null])),
    after: Object.fromEntries(keys.map((key) => [key, after[key] ?? null])),
  };
}

async function entryLabel(
  employeeId: string,
  entry: EntrySnapshot,
  session: ClientSession,
): Promise<string> {
  const employee = await EmployeeModel.findById(employeeId).select('name').session(session).lean();
  return `${employee?.name ?? 'Unknown'} · ${String(entry.date)} ${String(entry.startTime)}–${String(entry.endTime)}`;
}

function toEntityRef(record: { _id: Types.ObjectId; name: string }): EntityRef {
  return { id: record._id.toString(), name: record.name };
}
