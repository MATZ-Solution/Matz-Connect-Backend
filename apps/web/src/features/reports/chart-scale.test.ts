import { describe, expect, it } from 'vitest';
import { axisTicks } from './chart-scale';

describe('axisTicks', () => {
  it('uses whole, round steps and ends just past the largest value', () => {
    expect(axisTicks(5)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(axisTicks(3)).toEqual([0, 1, 2, 3]);
    expect(axisTicks(8)).toEqual([0, 2, 4, 6, 8]);
    expect(axisTicks(9.5)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(axisTicks(40)).toEqual([0, 10, 20, 30, 40]);
    expect(axisTicks(137)).toEqual([0, 50, 100, 150]);
    expect(axisTicks(1_234)).toEqual([0, 250, 500, 750, 1000, 1250]);
  });

  it('never has more than five intervals', () => {
    for (const max of [1, 6, 11, 23, 57, 99, 480, 5_000, 123_456]) {
      const ticks = axisTicks(max);
      expect(ticks.length - 1, `max ${max}`).toBeLessThanOrEqual(5);
      expect(ticks.at(-1), `max ${max}`).toBeGreaterThanOrEqual(max);
    }
  });

  it('shows at least one hour for small or empty values', () => {
    expect(axisTicks(0.5)).toEqual([0, 1]);
    expect(axisTicks(0)).toEqual([0, 1]);
  });
});
