import { minutesToHours, type CalendarDate, type DateRangeDto } from '@matz/shared';
import { Types } from 'mongoose';
import { LogEntryModel } from '../entries/log-entry.model.js';

/**
 * Which entries a figure covers: a date range, optionally one team's entries (D01: the team stored
 * on each entry) and optionally one employee's.
 */
export interface EntryScope {
  teamId: string | null;
  employeeId?: string | undefined;
  range: DateRangeDto;
}

/** The entry that closed a skill for an employee (D02). */
export interface Completion {
  employeeId: string;
  skillId: string;
  date: CalendarDate;
  startTime: string;
}

/** The MongoDB filter for the entries a scope covers. */
export function entryMatch(scope: EntryScope) {
  return {
    date: { $gte: scope.range.from, $lte: scope.range.to },
    ...(scope.teamId && { teamId: new Types.ObjectId(scope.teamId) }),
    ...(scope.employeeId && { employeeId: new Types.ObjectId(scope.employeeId) }),
  };
}

/**
 * D02: each employee's first Completed entry per skill, kept if it falls in the scope. Entries
 * after the range cannot change which completion came first, so they are never read.
 */
export async function firstCompletions(scope: EntryScope): Promise<Completion[]> {
  const rows = await LogEntryModel.aggregate<{
    _id: { employeeId: Types.ObjectId; skillId: Types.ObjectId };
    date: CalendarDate;
    startTime: string;
  }>([
    {
      $match: {
        entryType: 'learning',
        status: 'completed',
        skillId: { $type: 'objectId' },
        date: { $lte: scope.range.to },
        // Whose first completion it is depends only on their own entries, so ask for just theirs.
        ...(scope.employeeId && { employeeId: new Types.ObjectId(scope.employeeId) }),
      },
    },
    { $sort: { date: 1, startTime: 1, _id: 1 } },
    {
      $group: {
        _id: { employeeId: '$employeeId', skillId: '$skillId' },
        date: { $first: '$date' },
        startTime: { $first: '$startTime' },
        teamId: { $first: '$teamId' },
      },
    },
    // After grouping, the employee is inside `_id`, and the first stage already limited them.
    { $match: entryMatch({ ...scope, employeeId: undefined }) },
  ]);
  return rows.map((row) => ({
    employeeId: row._id.employeeId.toString(),
    skillId: row._id.skillId.toString(),
    date: row.date,
    startTime: row.startTime,
  }));
}

/** Minutes each employee logged on a skill up to and including the entry that closed it (D02). */
export async function completionMinutes(completions: Completion[]): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  if (completions.length === 0) return result;
  const history = await LogEntryModel.find({
    entryType: 'learning',
    $or: completions.map((completion) => ({
      employeeId: completion.employeeId,
      skillId: completion.skillId,
      date: { $lte: completion.date },
    })),
  })
    .select('employeeId skillId date startTime minutes')
    .lean();
  const byPair = new Map(completions.map((completion) => [pairKey(completion), completion]));
  for (const entry of history) {
    if (!entry.skillId) continue;
    const key = pairKey({
      employeeId: entry.employeeId.toString(),
      skillId: entry.skillId.toString(),
    });
    const completion = byPair.get(key);
    if (!completion) continue;
    const beforeOrAt =
      entry.date < completion.date ||
      (entry.date === completion.date && entry.startTime <= completion.startTime);
    if (beforeOrAt) result.set(key, (result.get(key) ?? 0) + entry.minutes);
  }
  return result;
}

export function averageHours(minutes: number[]): number | null {
  if (minutes.length === 0) return null;
  return minutesToHours(minutes.reduce((sum, value) => sum + value, 0) / minutes.length);
}

export function pairKey(pair: { employeeId: string; skillId: string }): string {
  return `${pair.employeeId}:${pair.skillId}`;
}
