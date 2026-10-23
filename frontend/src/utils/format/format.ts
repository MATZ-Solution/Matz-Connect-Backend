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

/** "21–27 Sep 2026", "25 Aug – 3 Sep 2026" or "28 Dec 2026 – 3 Jan 2027". */
export function formatDateRange(from: CalendarDate, to: CalendarDate): string {
  if (from === to) return formatCalendarDate(from);
  const [fromYear, fromMonth] = from.split('-');
  const [toYear, toMonth] = to.split('-');
  const end = formatCalendarDate(to);
  if (fromYear !== toYear) return `${formatCalendarDate(from)} – ${end}`;
  const [fromDay, fromMonthName] = formatCalendarDate(from).split(' ');
  if (fromMonth === toMonth) return `${fromDay ?? ''}–${end}`;
  return `${fromDay ?? ''} ${fromMonthName ?? ''} – ${end}`;
}

/** "24 Sep 2026, 14:05" for an instant, in the given timezone (D05, NFR18). */
export function formatDateTime(instant: Date | string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  const month = MONTHS[Number(part('month')) - 1] ?? '';
  return `${part('day')} ${month} ${part('year')}, ${part('hour')}:${part('minute')}`;
}

/** A share of a whole with one decimal place, e.g. 0.25 → "25.0%". */
export function formatPercent(share: number): string {
  return `${(share * 100).toFixed(1)}%`;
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

/** "Good morning" before noon, "Good afternoon" until 5 pm, then "Good evening", in the timezone. */
export function greeting(timeZone: string, now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(now),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
