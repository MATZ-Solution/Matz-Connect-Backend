import { describe, expect, it } from 'vitest';
import {
  endOfMonth,
  endOfWeek,
  startOfDayInZone,
  startOfMonth,
  startOfWeek,
} from './calendar-date.js';

describe('weeks run Monday to Sunday (D05)', () => {
  it.each([
    ['2026-09-21', '2026-09-21'], // Monday
    ['2026-09-25', '2026-09-21'], // Friday
    ['2026-09-27', '2026-09-21'], // Sunday
    ['2026-10-01', '2026-09-28'], // across a month boundary
  ])('the week of %s starts on %s', (date, monday) => {
    expect(startOfWeek(date)).toBe(monday);
  });

  it('ends the week on Sunday', () => {
    expect(endOfWeek('2026-09-25')).toBe('2026-09-27');
  });
});

describe('months', () => {
  it('finds the first and last day, including leap years', () => {
    expect(startOfMonth('2026-09-25')).toBe('2026-09-01');
    expect(endOfMonth('2026-09-25')).toBe('2026-09-30');
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
    expect(endOfMonth('2026-12-31')).toBe('2026-12-31');
  });
});

describe('startOfDayInZone (DR04: calendar dates in the company timezone)', () => {
  it('gives the instant a calendar day starts in the company timezone', () => {
    expect(startOfDayInZone('2026-09-25', 'Asia/Karachi').toISOString()).toBe(
      '2026-09-24T19:00:00.000Z',
    );
    expect(startOfDayInZone('2026-09-25', 'UTC').toISOString()).toBe('2026-09-25T00:00:00.000Z');
  });

  it('handles timezones with daylight saving time', () => {
    expect(startOfDayInZone('2026-07-01', 'Europe/London').toISOString()).toBe(
      '2026-06-30T23:00:00.000Z',
    );
    expect(startOfDayInZone('2026-01-15', 'Europe/London').toISOString()).toBe(
      '2026-01-15T00:00:00.000Z',
    );
  });
});
