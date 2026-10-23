import { ENTRY_POLICY, PAGINATION, isValidCalendarDate, minutesToHours } from '@matz/shared';
import { useEntries, type EditableEntryScope } from '../../api/hooks/entries.api';
import { latestEndTime } from './entry-times';

/**
 * The D03 preview for the day an entry is logged on: the day's other entries plus this one, and
 * where the last of them ended. The server gives the final word.
 */
export function useDayProjection({
  scope,
  date,
  entryId,
  minutes,
}: {
  scope: EditableEntryScope;
  date: string;
  /** The entry being edited, whose own time is not counted twice. */
  entryId: string | undefined;
  /** The minutes of the entry being typed, or null until its times make sense. */
  minutes: number | null;
}) {
  const dayEntries = useEntries(
    scope,
    { from: date, to: date, pageSize: PAGINATION.maxPageSize },
    { enabled: isValidCalendarDate(date) },
  );
  const entries = dayEntries.data?.data ?? [];
  const otherMinutes = entries
    .filter((other) => other.id !== entryId)
    .reduce((total, other) => total + other.minutes, 0);
  const projectedHours = minutesToHours(otherMinutes + (minutes ?? 0));

  return {
    projectedHours,
    overDailyLimit: minutes !== null && projectedHours > ENTRY_POLICY.dailyHoursWarning,
    lastEnd: latestEndTime(entries, entryId),
  };
}
