import {
  ENTRY_STATUSES,
  ENTRY_TYPES,
  FIELD_LIMITS,
  isValidCalendarDate,
  isValidClockTime,
  type CalendarDate,
  type ClockTime,
  type EntryStatus,
  type EntryType,
} from '@matz/shared';
import { Schema, model, type Types } from 'mongoose';

/** The core record: one task or activity by one employee on one day (Section 3). */
export interface LogEntry {
  _id: Types.ObjectId;
  employeeId: Types.ObjectId;
  /** D01: the team the employee belonged to when the entry was logged; null for team-less Admins. */
  teamId: Types.ObjectId | null;
  /** Calendar date in the company timezone (DR04). */
  date: CalendarDate;
  entryType: EntryType;
  projectId: Types.ObjectId | null;
  skillId: Types.ObjectId | null;
  /** DEC-031: the team an Admin talked with. Not `teamId`, which is the person's own team (D01). */
  withTeamId: Types.ObjectId | null;
  /** DEC-040: the Admin's own category of an Other entry. */
  categoryId: Types.ObjectId | null;
  description: string;
  startTime: ClockTime;
  endTime: ClockTime;
  /**
   * Duration computed by the server (DR03). Hours are derived from it (minutes / 60), so totals
   * add exactly instead of adding rounded hours.
   */
  minutes: number;
  /** DEC-083: Leave/Off in whole days; null for every other entry. */
  days: number | null;
  status: EntryStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const clockTime = {
  type: String,
  required: true,
  validate: { validator: isValidClockTime, message: 'Must be an HH:mm time' },
};

const logEntrySchema = new Schema<LogEntry>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    date: {
      type: String,
      required: true,
      validate: { validator: isValidCalendarDate, message: 'Must be a YYYY-MM-DD date' },
    },
    entryType: { type: String, enum: [...ENTRY_TYPES], required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    skillId: { type: Schema.Types.ObjectId, ref: 'Skill', default: null },
    withTeamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    categoryId: { type: Schema.Types.ObjectId, ref: 'EntryCategory', default: null },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: FIELD_LIMITS.descriptionMaxLength,
    },
    startTime: clockTime,
    endTime: clockTime,
    minutes: { type: Number, required: true, min: 1 },
    days: { type: Number, default: null, min: 1, max: 30 },
    status: { type: String, enum: [...ENTRY_STATUSES], required: true },
    notes: { type: String, default: null, maxlength: FIELD_LIMITS.notesMaxLength },
  },
  { timestamps: true, collection: 'log_entries' },
);

// 17.3 access patterns: entries by employee and date (history, overlaps, daily totals), by the
// team's members and date (D01 team reports), by project and date, and by skill and date.
logEntrySchema.index({ employeeId: 1, date: -1, startTime: -1 });
logEntrySchema.index({ teamId: 1, date: -1 });
logEntrySchema.index(
  { projectId: 1, date: -1 },
  { partialFilterExpression: { projectId: { $type: 'objectId' } } },
);
logEntrySchema.index(
  { skillId: 1, date: -1 },
  { partialFilterExpression: { skillId: { $type: 'objectId' } } },
);

// Company-wide date ranges: the Company Dashboard, reports and exports (NFR03), in date and time
// order with a stable tie-break.
logEntrySchema.index({ date: 1, startTime: 1, _id: 1 });

// DEC-069: what has just been logged, newest first.
logEntrySchema.index({ createdAt: -1 });

// D02 learning efficiency: each employee's first Completed entry per skill, found in date order.
logEntrySchema.index(
  { date: 1, startTime: 1 },
  { partialFilterExpression: { entryType: 'learning', status: 'completed' } },
);

export const LogEntryModel = model<LogEntry>('LogEntry', logEntrySchema);
