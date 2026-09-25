import { randomUUID } from 'node:crypto';
import type { EmployeeStatus, ProjectStatus, Role, SkillStatus, TeamStatus } from '@matz/shared';
import { PasswordHasher } from '../../src/core/security/password-hasher.js';
import {
  EmployeeModel,
  type EmployeeDocument,
} from '../../src/modules/employees/employee.model.js';
import { ProjectModel } from '../../src/modules/projects/project.model.js';
import { SkillModel } from '../../src/modules/skills/skill.model.js';
import { TeamModel, type TeamDocument } from '../../src/modules/teams/team.model.js';

export const DEFAULT_PASSWORD = 'correct-horse-battery';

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
  overrides: { name?: string; category?: string; status?: SkillStatus } = {},
) {
  return SkillModel.create({
    name: overrides.name ?? `Skill ${uniqueSuffix()}`,
    category: overrides.category ?? 'MERN / Dev',
    status: overrides.status ?? 'active',
  });
}
