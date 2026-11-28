import { describe, expect, it } from 'vitest';
import {
  formatCalendarDate,
  formatDateRange,
  formatDateTime,
  formatHours,
  sumHours,
  formatLongDate,
  formatPercent,
  greeting,
} from './format';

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

describe('hours (UI09)', () => {
  it('writes hours as hours and minutes (DEC-039)', () => {
    expect(formatHours(1.5)).toBe('1h 30m');
    expect(formatHours(0.33)).toBe('20m');
    expect(formatHours(12)).toBe('12h');
    expect(formatHours(0)).toBe('0m');
  });

  it("gives back the exact minutes from the server's two-decimal hours", () => {
    for (let minutes = 0; minutes <= 1440; minutes += 1) {
      const hours = Math.round((minutes / 60) * 100) / 100;
      expect(Math.round(hours * 60)).toBe(minutes);
    }
  });

  it('adds hours up in minutes, so rounded parts do not drift', () => {
    // Three 20-minute parts arrive as 0.33 each: adding the decimals would give 59 minutes.
    expect(formatHours(sumHours([0.33, 0.33, 0.33]))).toBe('1h');
  });
});

describe('formatDateRange', () => {
  it('writes a range as briefly as it stays clear (NFR18)', () => {
    expect(formatDateRange('2026-09-25', '2026-09-25')).toBe('25 Sep 2026');
    expect(formatDateRange('2026-09-21', '2026-09-27')).toBe('21–27 Sep 2026');
    expect(formatDateRange('2026-08-25', '2026-09-03')).toBe('25 Aug – 3 Sep 2026');
    expect(formatDateRange('2026-12-28', '2027-01-03')).toBe('28 Dec 2026 – 3 Jan 2027');
  });
});

describe('formatPercent', () => {
  it('shows a share with one decimal place', () => {
    expect(formatPercent(0.25)).toBe('25.0%');
    expect(formatPercent(0.12345)).toBe('12.3%');
    expect(formatPercent(0)).toBe('0.0%');
  });
});

describe('formatDateTime', () => {
  it('shows an instant as a date and 24-hour time in the company timezone (D05)', () => {
    expect(formatDateTime('2026-09-24T09:05:00.000Z', 'Asia/Karachi')).toBe('24 Sep 2026, 14:05');
    expect(formatDateTime('2026-09-24T20:30:00.000Z', 'Asia/Karachi')).toBe('25 Sep 2026, 01:30');
  });
});

describe('greeting', () => {
  it('follows the time of day in the company timezone (D05)', () => {
    // 04:00 UTC is 09:00 in Karachi; 10:00 UTC is 15:00; 14:00 UTC is 19:00.
    expect(greeting('Asia/Karachi', new Date('2026-09-26T04:00:00Z'))).toBe('Good morning');
    expect(greeting('Asia/Karachi', new Date('2026-09-26T10:00:00Z'))).toBe('Good afternoon');
    expect(greeting('Asia/Karachi', new Date('2026-09-26T14:00:00Z'))).toBe('Good evening');
  });
});
