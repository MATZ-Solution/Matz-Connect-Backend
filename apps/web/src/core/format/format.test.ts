import { describe, expect, it } from 'vitest';
import { formatCalendarDate, formatLongDate } from './format';

describe('date formatting (NFR18)', () => {
  it('shows calendar dates as "25 Sep 2026"', () => {
    expect(formatCalendarDate('2026-09-25')).toBe('25 Sep 2026');
    expect(formatCalendarDate('2026-01-05')).toBe('5 Jan 2026');
  });

  it('shows today with the weekday in the company timezone', () => {
    // 20:30 UTC on 24 Sep is already 25 Sep in Karachi (UTC+5).
    const instant = new Date('2026-09-24T20:30:00Z');
    expect(formatLongDate(instant, 'Asia/Karachi')).toBe('Friday, 25 Sep 2026');
  });
});
