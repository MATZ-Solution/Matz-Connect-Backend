import { randomUUID } from 'node:crypto';
import {
  durationMinutes,
  type EmployeeStatus,
  type EntryStatus,
  type EntryType,
  type ProjectStatus,
  type Role,
  type SkillStatus,
  type TeamStatus,
} from '@matz/shared';
import type { Types } from 'mongoose';
import { PasswordHasher } from '../../src/utils/password-hasher.js';
import { EmployeeModel, type EmployeeDocument } from '../../src/models/employee.model.js';
import { LogEntryModel } from '../../src/models/log-entry.model.js';
import { ProjectModel } from '../../src/models/project.model.js';
import { SkillModel } from '../../src/models/skill.model.js';
import { TeamModel, type TeamDocument } from '../../src/models/team.model.js';

export const DEFAULT_PASSWORD = 'correct-horse-battery';

let nextCnic = 1;
/** DEC-082: valid identity details for someone added through the API, a different CNIC each time. */
export function identityDetails() {
  const serial = String(nextCnic++).padStart(7, '0');
  return {
    cnic: `35202-${serial}-1`,
    phone: '0300-1234567',
    currentAddress: 'House 12, Street 4, G-9/2, Islamabad',
    permanentAddress: 'House 7, Mall Road, Lahore',
  };
}

const hasher = new PasswordHasher(4);

function uniqueSuffix(): string {
  return randomUUID().slice(0, 8);
}

export function createTeam(
  overrides: { name?: string; status?: TeamStatus } = {},
): Promise<TeamDocument> {
  return TeamModel.create({
    name: overrides.name ?? `Team ${uniqueSuffix()}`,
    status: overrides.status ?? 'active',
  });
}

export interface EmployeeFixture {
  name?: string;
  email?: string;
  role?: Role;
  status?: EmployeeStatus;
  team?: TeamDocument | null;
  /** Pass null for an invited employee who has not set a password yet. */
  password?: string | null;
  joinedAt?: string;
}

/** Creates an employee directly in the database. Non-admins get a new team unless one is given. */
export async function createEmployee(fixture: EmployeeFixture = {}): Promise<EmployeeDocument> {
  const role = fixture.role ?? 'employee';
  const team =
    fixture.team !== undefined ? fixture.team : role === 'admin' ? null : await createTeam();
  const password = fixture.password === undefined ? DEFAULT_PASSWORD : fixture.password;
  return EmployeeModel.create({
    name: fixture.name ?? `Person ${uniqueSuffix()}`,
    email: fixture.email ?? `person.${uniqueSuffix()}@matz.test`,
    role,
    status: fixture.status ?? 'active',
    teamId: team?._id ?? null,
    joinedAt: fixture.joinedAt ?? '2026-09-01',
    passwordHash: password === null ? null : await hasher.hash(password),
  });
}

export function createProject(
  team: TeamDocument,
  overrides: { name?: string; status?: ProjectStatus } = {},
) {
  return ProjectModel.create({
    name: overrides.name ?? `Project ${uniqueSuffix()}`,
    teamId: team._id,
    status: overrides.status ?? 'active',
  });
}

export function createSkill(
  overrides: {
    name?: string;
    category?: string;
    status?: SkillStatus;
    /** Whose skill it is (DEC-032); omit for an old company skill with no owner. */
    owner?: EmployeeDocument;
  } = {},
) {
  return SkillModel.create({
    name: overrides.name ?? `Skill ${uniqueSuffix()}`,
    ownerId: overrides.owner?._id ?? null,
    category: overrides.category ?? 'MERN / Dev',
    status: overrides.status ?? 'active',
  });
}

export interface EntryFixture {
  date: string;
  entryType?: EntryType;
  projectId?: Types.ObjectId | null;
  skillId?: Types.ObjectId | null;
  startTime?: string;
  endTime?: string;
  status?: EntryStatus;
  description?: string;
  /** Defaults to the employee's current team, as when the entry is logged (D01). */
  teamId?: Types.ObjectId | null;
}

/** Creates an entry directly, e.g. history older than the 7-day window, for report tests. */
export function createEntry(employee: EmployeeDocument, fixture: EntryFixture) {
  const startTime = fixture.startTime ?? '09:00';
  const endTime = fixture.endTime ?? '10:00';
  return LogEntryModel.create({
    employeeId: employee._id,
    teamId: fixture.teamId !== undefined ? fixture.teamId : employee.teamId,
    date: fixture.date,
    entryType: fixture.entryType ?? 'meeting',
    projectId: fixture.projectId ?? null,
    skillId: fixture.skillId ?? null,
    description: fixture.description ?? 'Work',
    startTime,
    endTime,
    minutes: durationMinutes(startTime, endTime),
    status: fixture.status ?? 'completed',
    notes: null,
  });
}
