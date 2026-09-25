import type { CalendarDate } from '@matz/shared';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-09-25" → "25 Sep 2026" (NFR18). Calendar dates have no timezone, so none is applied. */
export function formatCalendarDate(date: CalendarDate): string {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return date;
  return `${day} ${MONTHS[month - 1] ?? ''} ${year}`;
}

/**
 * "Friday, 25 Sep 2026" for an instant, in the given timezone (D05). Month names come from
 * NFR18's format, not the browser's locale data, which may abbreviate September as "Sept".
 */
export function formatLongDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  const month = MONTHS[Number(part('month')) - 1] ?? '';
  return `${part('weekday')}, ${part('day')} ${month} ${part('year')}`;
}

/** Hours always with two decimal places, e.g. "1.50" (UI09). */
export function formatHours(hours: number): string {
  return hours.toFixed(2);
}

/** "09:00–10:30". */
export function formatTimeRange(startTime: string, endTime: string): string {
  return `${startTime}–${endTime}`;
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}
