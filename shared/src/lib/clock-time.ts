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
