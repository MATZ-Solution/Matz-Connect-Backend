/** Round step sizes, repeated for every power of ten: 1, 2, 2.5, 5, 10, 20, 25, 50 and so on. */
const STEP_MULTIPLIERS = [1, 2, 2.5, 5] as const;
const MAX_INTERVALS = 5;

/**
 * Axis ticks for hours: whole, round steps from zero to just past the largest value, with at
 * most five intervals, so bars fill the plot instead of stopping far short of the last tick.
 */
export function axisTicks(max: number): number[] {
  const target = Math.max(max, 1);
  let magnitude = 1;
  for (;;) {
    for (const multiplier of STEP_MULTIPLIERS) {
      const step = multiplier * magnitude;
      // A step of 2.5 is only round from 25 upwards; below that it would give fractional ticks.
      if (!Number.isInteger(step)) continue;
      const intervals = Math.ceil(target / step);
      if (intervals <= MAX_INTERVALS) {
        return Array.from({ length: intervals + 1 }, (_, index) => index * step);
      }
    }
    magnitude *= 10;
  }
}
