import type { Role } from './roles.js';

/** The six types employees and Team Leads log (Section 3). */
export const EMPLOYEE_ENTRY_TYPES = [
  'project_work',
  'learning',
  'meeting',
  'admin_documentation',
  'leave_off',
  'bench',
] as const;

export type EmployeeEntryType = (typeof EMPLOYEE_ENTRY_TYPES)[number];

/** DEC-031: the only two types the Admin logs. */
export const ADMIN_ENTRY_TYPES = ['team_talk', 'other'] as const;

/** D16: stored codes; screens show the labels, which can change without touching stored entries. */
export const ENTRY_TYPES = [...EMPLOYEE_ENTRY_TYPES, ...ADMIN_ENTRY_TYPES] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

/** The types a role may log: the Admin the two admin types, everyone else the six (DEC-031). */
export function entryTypesFor(role: Role): readonly EntryType[] {
  return role === 'admin' ? ADMIN_ENTRY_TYPES : EMPLOYEE_ENTRY_TYPES;
}

export const ENTRY_TYPE_LABELS: Readonly<Record<EntryType, string>> = {
  project_work: 'Project Work',
  learning: 'Learning/Upskilling',
  meeting: 'Meeting',
  admin_documentation: 'Admin/Documentation',
  leave_off: 'Leave/Off',
  bench: 'Bench',
  team_talk: 'Talked with a team',
  other: 'Other',
};

export const ENTRY_STATUSES = [
  'completed',
  'in_progress',
  'blocked',
  'ongoing',
  'not_started',
] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

export const ENTRY_STATUS_LABELS: Readonly<Record<EntryStatus, string>> = {
  completed: 'Completed',
  in_progress: 'In Progress',
  blocked: 'Blocked',
  ongoing: 'Ongoing',
  not_started: 'Not Started',
};

/**
 * Section 6 conditional fields: Project Work needs a project and Learning/Upskilling a skill;
 * Talked with a team (DEC-031) needs the team talked with; every other type uses none.
 */
export function requiredReference(type: EntryType): 'project' | 'skill' | 'team' | null {
  if (type === 'project_work') return 'project';
  if (type === 'learning') return 'skill';
  if (type === 'team_talk') return 'team';
  return null;
}

/**
 * DEC-030: only work that has progress to report takes a status. A meeting happens, and leave and
 * bench are simply a state, so asking whether they are "blocked" or "in progress" makes no sense.
 */
export function usesStatus(type: EntryType): boolean {
  return type === 'project_work' || type === 'learning' || type === 'admin_documentation';
}

/** The status stored for a type that takes none, so every entry still has one. */
export const NO_STATUS_VALUE: EntryStatus = 'completed';

/** D17: Leave/Off is not worked time; every other type, including Bench, is. */
export function isWorkedTime(type: EntryType): boolean {
  return type !== 'leave_off';
}

/**
 * EMP11 hint shown under Status for learning entries, worded for D02 as adopted: an employee
 * completes a skill once, with their first entry for it marked Completed.
 */
export const LEARNING_COMPLETED_HINT =
  'Choose Completed only when you have finished learning this skill. Your first Completed entry closes the skill, and its learning time is measured up to that entry.';
