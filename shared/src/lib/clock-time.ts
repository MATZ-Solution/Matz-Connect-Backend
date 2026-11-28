/** A time of day in 24-hour form, "HH:mm" (NFR18). Entries never cross midnight (D03). */
export type ClockTime = string;

const CLOCK_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidClockTime(text: string): boolean {
  return CLOCK_TIME_PATTERN.test(text);
}

export function minutesSinceMidnight(time: ClockTime): number {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return hours * 60 + minutes;
}

/** Minutes from start to end on the same day; the server stores this, never a typed value (DR03). */
export function durationMinutes(start: ClockTime, end: ClockTime): number {
  return minutesSinceMidnight(end) - minutesSinceMidnight(start);
}

/** Hours rounded to two decimals for display (UI09). Totals should add minutes first. */
export function minutesToHours(minutes: number): number {
  return Math.round((minutes / 60) * 100) / 100;
}

export interface TimeRange {
  startTime: ClockTime;
  endTime: ClockTime;
}

/** True when two ranges share any time; ranges that only touch (12:00 end, 12:00 start) do not. */
export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  // Zero-padded HH:mm strings sort in time order, so they compare directly.
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

/**
 * A duration as people say it: "45m", "1h", "1h 30m" (DEC-039). Rounded to whole minutes; a
 * negative difference keeps its sign.
 */
export function formatDuration(minutes: number): string {
  const total = Math.round(Math.abs(minutes));
  const sign = minutes < 0 && total > 0 ? '-' : '';
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${sign}${rest}m`;
  // "2,528h" is easier to take in than "2528h".
  const shown = `${sign}${hours.toLocaleString('en-GB')}h`;
  return rest === 0 ? shown : `${shown} ${rest}m`;
}
