import { describe, expect, it } from 'vitest';
import { periodOf, periodRange } from './report-periods';

// Thursday 24 Sep 2026.
const TODAY = '2026-09-24';

describe('report periods', () => {
  it('turns each preset into a date range in the company calendar', () => {
    expect(periodRange('today', TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(periodRange('this-month', TODAY)).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(periodRange('last-month', TODAY)).toEqual({ from: '2026-08-01', to: '2026-08-31' });
    expect(periodRange('this-week', TODAY)).toEqual({ from: '2026-09-21', to: '2026-09-27' });
    expect(periodRange('last-week', TODAY)).toEqual({ from: '2026-09-14', to: '2026-09-20' });
    expect(periodRange('this-year', TODAY)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('crosses a year boundary for last month in January', () => {
    expect(periodRange('last-month', '2027-01-10')).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
  });

  it('names the preset a range matches, with no range meaning this month (Section 7)', () => {
    expect(periodOf({}, TODAY)).toBe('this-month');
    expect(periodOf({ from: '2026-08-01', to: '2026-08-31' }, TODAY)).toBe('last-month');
    expect(periodOf({ from: '2026-09-02', to: '2026-09-30' }, TODAY)).toBe('custom');
    expect(periodOf({ from: '2026-09-01' }, TODAY)).toBe('custom');
  });

  it('tells today from one other day, and one day from a longer range', () => {
    expect(periodOf({ from: TODAY, to: TODAY }, TODAY)).toBe('today');
    expect(periodOf({ from: '2026-09-10', to: '2026-09-10' }, TODAY)).toBe('date');
    expect(periodOf({ from: '2026-09-10', to: '2026-09-11' }, TODAY)).toBe('custom');
  });
});
