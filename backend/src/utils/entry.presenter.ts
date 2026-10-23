import { minutesToHours, type EntityRef, type LogEntryDto } from '@matz/shared';
import type { Types } from 'mongoose';
import type { LogEntry } from '../models/log-entry.model.js';

interface NamedRef {
  _id: Types.ObjectId;
  name: string;
}

/** An entry after populate('projectId' and 'skillId', 'name'). */
export type EntryWithRefs = Omit<LogEntry, 'projectId' | 'skillId'> & {
  projectId: NamedRef | null;
  skillId: NamedRef | null;
};

export const ENTRY_REFERENCES = [
  { path: 'projectId', select: 'name' },
  { path: 'skillId', select: 'name' },
];

function toRef(record: NamedRef | null): EntityRef | null {
  return record ? { id: record._id.toString(), name: record.name } : null;
}

export function toLogEntryDto(entry: EntryWithRefs, editable: boolean): LogEntryDto {
  return {
    id: entry._id.toString(),
    date: entry.date,
    entryType: entry.entryType,
    project: toRef(entry.projectId),
    skill: toRef(entry.skillId),
    description: entry.description,
    startTime: entry.startTime,
    endTime: entry.endTime,
    minutes: entry.minutes,
    hours: minutesToHours(entry.minutes),
    status: entry.status,
    notes: entry.notes,
    editable,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}
