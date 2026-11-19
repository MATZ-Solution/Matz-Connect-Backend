/** D16: stored codes; screens show the labels, which can change without touching stored entries. */
export const ENTRY_TYPES = [
  'project_work',
  'learning',
  'meeting',
  'admin_documentation',
  'leave_off',
  'bench',
] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

export const ENTRY_TYPE_LABELS: Readonly<Record<EntryType, string>> = {
  project_work: 'Project Work',
  learning: 'Learning/Upskilling',
  meeting: 'Meeting',
  admin_documentation: 'Admin/Documentation',
  leave_off: 'Leave/Off',
  bench: 'Bench',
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
 * every other type uses neither.
 */
export function requiredReference(type: EntryType): 'project' | 'skill' | null {
  if (type === 'project_work') return 'project';
  if (type === 'learning') return 'skill';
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

/**
 * DEC-030: Leave/Off covers the whole working day, so no start or end time is asked for. Bench does
 * not: time on the bench can be a part of the day, so it keeps its times.
 */
export function coversWholeDay(type: EntryType): boolean {
  return type === 'leave_off';
}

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
