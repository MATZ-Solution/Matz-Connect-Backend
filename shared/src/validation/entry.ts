import { z } from 'zod';
import {
  ENTRY_STATUSES,
  ENTRY_TYPES,
  NO_STATUS_VALUE,
  requiredReference,
  usesStatus,
} from '../domain/entry.js';
import { isValidClockTime } from '../lib/clock-time.js';
import { FIELD_LIMITS, LEAVE_POLICY } from '../policy.js';
import {
  calendarDateSchema,
  createListQuerySchema,
  objectIdSchema,
  passwordSchema,
} from './common.js';

export const clockTimeSchema = z.string().refine(isValidClockTime, 'Enter a time as HH:mm');

/** A time, or an empty box: DEC-083's Leave/Off has none. */
const optionalClockTime = z
  .string()
  .refine((time) => time === '' || isValidClockTime(time), 'Enter a time as HH:mm')
  .optional();

/** DEC-083: whole days of leave, from a list (which gives text) or the API (a number). */
const leaveDays = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((days) =>
    days === '' || days === null || days === undefined ? undefined : Number(days),
  )
  .pipe(
    z
      .number({ error: 'Choose how many days' })
      .int('Choose a whole number of days')
      .min(1, 'Choose at least 1 day')
      .max(LEAVE_POLICY.maxDays, `Choose at most ${LEAVE_POLICY.maxDays} days`)
      .optional(),
  );

/**
 * A log entry as submitted from New Log Entry or an edit (EMP06, D15). The date rule (DEC-030),
 * overlaps (D03) and project/skill availability (D14) need the database and are checked by
 * the server. Unknown fields, including any "hours" the browser sends, are dropped (EMP09).
 *
 * DEC-030: Meeting, Leave/Off and Bench take no status; whatever the browser sends for those is
 * replaced by Completed.
 */
export const entrySchema = z
  .object({
    date: calendarDateSchema,
    entryType: z.enum(ENTRY_TYPES),
    projectId: objectIdSchema.nullish(),
    skillId: objectIdSchema.nullish(),
    /** DEC-031: the team an Admin talked with. Not the team the person belongs to (D01). */
    withTeamId: objectIdSchema.nullish(),
    /** DEC-040: the Admin's own category for an Other entry. */
    categoryId: objectIdSchema.nullish(),
    description: z
      .string()
      .trim()
      .min(1, 'Required')
      .max(
        FIELD_LIMITS.descriptionMaxLength,
        `Use at most ${FIELD_LIMITS.descriptionMaxLength} characters`,
      ),
    // DEC-083: Leave/Off has no times; an empty box means none was given.
    startTime: optionalClockTime,
    endTime: optionalClockTime,
    days: leaveDays,
    status: z.enum(ENTRY_STATUSES).nullish(),
    notes: z
      .string()
      .trim()
      .max(FIELD_LIMITS.notesMaxLength, `Use at most ${FIELD_LIMITS.notesMaxLength} characters`)
      .nullish(),
  })
  .superRefine((entry, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    if (entry.entryType === 'leave_off') {
      if (entry.days === undefined) issue('days', 'Choose how many days');
    } else {
      if (!entry.startTime) issue('startTime', 'Required');
      if (!entry.endTime) issue('endTime', 'Required');
      // D03: also rules out entries that cross midnight.
      if (isValidClockTime(entry.startTime ?? '') && isValidClockTime(entry.endTime ?? '')) {
        if ((entry.endTime ?? '') <= (entry.startTime ?? ''))
          issue('endTime', 'End time must be later than start time');
      }
    }
    if (usesStatus(entry.entryType) && !entry.status) issue('status', 'Required');
    const needs = requiredReference(entry.entryType);
    if (needs === 'project' && !entry.projectId) issue('projectId', 'Choose a project');
    if (needs === 'skill' && !entry.skillId) issue('skillId', 'Choose a skill');
    if (needs === 'team' && !entry.withTeamId) issue('withTeamId', 'Choose a team');
  })
  .transform((entry) => {
    const needs = requiredReference(entry.entryType);
    const leave = entry.entryType === 'leave_off';
    return {
      ...entry,
      startTime: leave ? LEAVE_POLICY.dayStart : (entry.startTime ?? ''),
      endTime: leave ? LEAVE_POLICY.dayEnd : (entry.endTime ?? ''),
      days: leave ? (entry.days ?? 1) : null,
      status: usesStatus(entry.entryType) ? (entry.status ?? NO_STATUS_VALUE) : NO_STATUS_VALUE,
      // Section 6: a project or skill the entry type does not use is not stored.
      projectId: needs === 'project' ? (entry.projectId ?? null) : null,
      skillId: needs === 'skill' ? (entry.skillId ?? null) : null,
      withTeamId: needs === 'team' ? (entry.withTeamId ?? null) : null,
      categoryId: entry.entryType === 'other' ? (entry.categoryId ?? null) : null,
      notes: entry.notes || null,
    };
  });

export const ENTRY_SORT_FIELDS = ['date'] as const;

const entryListFields = createListQuerySchema(ENTRY_SORT_FIELDS).extend({
  from: calendarDateSchema.optional(),
  to: calendarDateSchema.optional(),
  projectId: objectIdSchema.optional(),
  skillId: objectIdSchema.optional(),
});

const rangeInOrder = (query: { from?: string | undefined; to?: string | undefined }) =>
  !query.from || !query.to || query.from <= query.to;
const RANGE_ORDER = { path: ['to'], message: 'End date must be on or after the start date' };

/** My History and the other entry lists (EMP13, EMP14, TL04, ADM04). */
export const entryListQuerySchema = entryListFields.refine(rangeInOrder, RANGE_ORDER);

/** A team member's history (TL04). Admins pass the team they are viewing (D20). */
export const teamEntryListQuerySchema = entryListFields
  .extend({ teamId: objectIdSchema.optional() })
  .refine(rangeInOrder, RANGE_ORDER);

/** Routes that address one employee's entry (ADM12). */
export const employeeEntryParamsSchema = z.object({ id: objectIdSchema, entryId: objectIdSchema });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(1024),
  newPassword: passwordSchema,
});

export type EntryInput = z.input<typeof entrySchema>;
export type EntryData = z.output<typeof entrySchema>;
export type EntryListQuery = z.output<typeof entryListQuerySchema>;
export type TeamEntryListQuery = z.output<typeof teamEntryListQuerySchema>;
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
export type ChangePasswordData = z.output<typeof changePasswordSchema>;
