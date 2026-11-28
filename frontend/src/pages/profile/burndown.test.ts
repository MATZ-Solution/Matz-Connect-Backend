import { describe, expect, it } from 'vitest';
import { buildBurndown } from './burndown';

// Monday 21 to Sunday 27 September 2026: five working days, so a 40-hour target.
const WEEK = { from: '2026-09-21', to: '2026-09-27' };
const day = (date: string, workedHours: number, leaveHours = 0) => ({
  date,
  workedHours,
  leaveHours,
});

describe('burndown of a period (DEC-041)', () => {
  it('starts from 8 hours for each Monday to Friday, burning down evenly to zero', () => {
    const chart = buildBurndown({ range: WEEK, asOf: '2026-09-27', days: [] });

    expect(chart.targetHours).toBe(40);
    expect(chart.weekdays).toBe(5);
    expect(chart.points.map((point) => point.ideal)).toEqual([32, 24, 16, 8, 0, 0, 0]);
  });

  it('lowers the remaining work by the hours logged each day, up to today', () => {
    const chart = buildBurndown({
      range: WEEK,
      asOf: '2026-09-23',
      days: [day('2026-09-21', 8), day('2026-09-22', 4), day('2026-09-23', 10)],
    });

    expect(chart.points.map((point) => point.remaining)).toEqual([
      32,
      28,
      18,
      null,
      null,
      null,
      null,
    ]);
    expect(chart.workedHours).toBe(22);
    expect(chart.remainingHours).toBe(18);
    // The ideal on Wednesday is 16 hours left, so 18 left is 2 hours behind.
    expect(chart.aheadHours).toBe(-2);
  });

  it('takes leave out of the target, at most a working day per day', () => {
    const chart = buildBurndown({
      range: WEEK,
      asOf: '2026-09-27',
      days: [day('2026-09-22', 0, 8), day('2026-09-23', 0, 10)],
    });

    expect(chart.leaveHours).toBe(16);
    expect(chart.targetHours).toBe(24);
  });

  it('ignores leave on a weekend, which had no hours to give back', () => {
    const chart = buildBurndown({
      range: WEEK,
      asOf: '2026-09-27',
      days: [day('2026-09-26', 0, 8)],
    });

    expect(chart.targetHours).toBe(40);
  });

  it('counts weekend work, and never goes below zero', () => {
    const chart = buildBurndown({
      range: WEEK,
      asOf: '2026-09-27',
      days: [day('2026-09-21', 20), day('2026-09-26', 25)],
    });

    expect(chart.points.at(-1)?.remaining).toBe(0);
    expect(chart.remainingHours).toBe(0);
    expect(chart.extraHours).toBe(5);
  });

  it('adds up in minutes, so three 20-minute days are exactly one hour', () => {
    const chart = buildBurndown({
      range: WEEK,
      asOf: '2026-09-23',
      days: [day('2026-09-21', 0.33), day('2026-09-22', 0.33), day('2026-09-23', 0.33)],
    });

    expect(chart.workedHours).toBe(1);
    expect(chart.remainingHours).toBe(39);
  });

  it('has nothing to show before the period begins', () => {
    const chart = buildBurndown({ range: WEEK, asOf: '2026-09-20', days: [] });

    expect(chart.points.every((point) => point.remaining === null)).toBe(true);
    expect(chart.remainingHours).toBe(40);
    expect(chart.aheadHours).toBe(0);
  });
});
