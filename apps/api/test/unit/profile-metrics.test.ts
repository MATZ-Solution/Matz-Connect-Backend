import { describe, expect, it } from 'vitest';
import {
  bucketDays,
  bucketWeeks,
  countWeekdayDates,
  countWeekdays,
  elapsedRange,
  previousRangeOf,
  weekStarts,
} from '../../src/modules/profile/profile-metrics.js';

// 2026-09-21 is a Monday (D05: weeks run Monday to Sunday).
describe('profile periods', () => {
  it('stops a period at today, and has nothing to show for one that has not begun', () => {
    expect(elapsedRange({ from: '2026-09-01', to: '2026-09-30' }, '2026-09-26')).toEqual({
      from: '2026-09-01',
      to: '2026-09-26',
    });
    expect(elapsedRange({ from: '2026-08-01', to: '2026-08-31' }, '2026-09-26')).toEqual({
      from: '2026-08-01',
      to: '2026-08-31',
    });
    expect(elapsedRange({ from: '2026-10-01', to: '2026-10-31' }, '2026-09-26')).toBeNull();
  });

  it('compares with the stretch of the same length just before', () => {
    expect(previousRangeOf({ from: '2026-09-01', to: '2026-09-26' })).toEqual({
      from: '2026-08-06',
      to: '2026-08-31',
    });
    expect(previousRangeOf({ from: '2026-09-21', to: '2026-09-21' })).toEqual({
      from: '2026-09-20',
      to: '2026-09-20',
    });
  });

  it('counts Monday to Friday days, so a weekend is never missing work', () => {
    expect(countWeekdays('2026-09-21', '2026-09-27')).toBe(5);
    expect(countWeekdays('2026-09-26', '2026-09-27')).toBe(0);
    expect(countWeekdays('2026-09-24', '2026-09-29')).toBe(4);
  });

  it('counts only weekday dates as days logged, so weekend work can never pass the weekdays it is set against', () => {
    const rows = [
      { date: '2026-09-19' }, // Saturday
      { date: '2026-09-21' },
      { date: '2026-09-21' },
      { date: '2026-09-27' }, // Sunday
    ];

    expect(countWeekdayDates(rows)).toBe(1);
  });

  it('lists the Monday of every week the period touches, including empty ones', () => {
    expect(weekStarts('2026-09-16', '2026-10-05')).toEqual([
      '2026-09-14',
      '2026-09-21',
      '2026-09-28',
      '2026-10-05',
    ]);
  });
});

describe('profile day and week figures', () => {
  const rows = [
    { date: '2026-09-21', entryType: 'project_work', minutes: 240 },
    { date: '2026-09-21', entryType: 'learning', minutes: 90 },
    { date: '2026-09-22', entryType: 'leave_off', minutes: 480 },
    { date: '2026-09-29', entryType: 'meeting', minutes: 60 },
  ] as const;

  it('gives each day its worked hours and its leave hours separately (D17)', () => {
    expect(bucketDays(rows)).toEqual([
      { date: '2026-09-21', workedHours: 5.5, leaveHours: 0 },
      { date: '2026-09-22', workedHours: 0, leaveHours: 8 },
      { date: '2026-09-29', workedHours: 1, leaveHours: 0 },
    ]);
  });

  it('adds up each Monday-to-Sunday week by type, with a row for a week with no entries', () => {
    const weeks = bucketWeeks(rows, { from: '2026-09-21', to: '2026-10-05' });

    expect(weeks.map((week) => week.weekStart)).toEqual(['2026-09-21', '2026-09-28', '2026-10-05']);
    expect(weeks[0]?.hoursByType).toMatchObject({ project_work: 4, learning: 1.5, leave_off: 8 });
    expect(weeks[1]?.hoursByType.meeting).toBe(1);
    expect(Object.values(weeks[2]?.hoursByType ?? {}).every((hours) => hours === 0)).toBe(true);
  });
});
