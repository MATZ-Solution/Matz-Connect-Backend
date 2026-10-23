import { formatCalendarDate, formatHours } from '../../utils/format/format';

/** Under this many percent apart, two periods are called about the same. */
const SAME_WITHIN_PERCENT = 1;

/**
 * How a period's hours compare with the same person's previous period, in words, so the change is
 * never carried by an arrow or a colour alone. Empty when there is nothing to compare.
 */
export function compareWithPrevious(current: number, previous: number): string {
  if (current === 0 && previous === 0) return '';
  if (previous === 0) return 'Nothing was logged in the previous period';
  if (current === 0) {
    return `Nothing logged this period, against ${formatHours(previous)} hours before`;
  }
  const change = Math.round(((current - previous) / previous) * 100);
  if (Math.abs(change) < SAME_WITHIN_PERCENT) return 'About the same as the previous period';
  return `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than the previous period`;
}

/** A part as a whole-number percentage of the whole. */
export function share(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%';
}

/** "2026-09-21" → "21 Sep": short enough for a chart axis, in the same month names as everywhere else (NFR18). */
export function shortDate(date: string): string {
  return formatCalendarDate(date).replace(/ \d{4}$/, '');
}
