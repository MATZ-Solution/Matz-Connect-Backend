import { isValidClockTime, minutesSinceMidnight, type ClockTime } from '@matz/shared';

/** The quick buttons that set the end time from the start time, in minutes. */
export const QUICK_DURATIONS = [15, 30, 60, 120] as const;

const MINUTES_PER_DAY = 24 * 60;

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** "15 min", "1 h", "2 h". */
export function durationLabel(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${minutes / 60} h`;
}

/**
 * The end time a quick duration gives, or null when the start is not a time yet or the end
 * would pass midnight, which an entry never does (D03).
 */
export function endAfter(start: string, minutes: number): ClockTime | null {
  if (!isValidClockTime(start)) return null;
  const end = minutesSinceMidnight(start) + minutes;
  if (end >= MINUTES_PER_DAY) return null;
  return `${twoDigits(Math.floor(end / 60))}:${twoDigits(end % 60)}`;
}

/**
 * When the day's last entry ended: the usual start of the next one (EMP10). Null when the day
 * has no other entries.
 */
export function latestEndTime(
  entries: readonly { id: string; endTime: ClockTime }[],
  exceptId?: string,
): ClockTime | null {
  return entries.reduce<ClockTime | null>(
    (latest, entry) =>
      entry.id !== exceptId && (latest === null || entry.endTime > latest) ? entry.endTime : latest,
    null,
  );
}
