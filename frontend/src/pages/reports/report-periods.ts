import {
  addDays,
  endOfMonth,
  endOfWeek,
  startOfMonth,
  startOfWeek,
  type CalendarDate,
  type DateRangeDto,
} from '@matz/shared';

/** Quick choices for the report date range; weeks run Monday to Sunday (TL01). */
export const PERIODS = [
  'today',
  'this-week',
  'this-month',
  'last-week',
  'last-month',
  'this-year',
] as const;
export type Period = (typeof PERIODS)[number];

/** One chosen day other than today ("dated stats"), and a free From and To range. */
export type OtherChoice = 'date' | 'custom';

export const PERIOD_LABELS: Readonly<Record<Period | OtherChoice, string>> = {
  today: 'Today',
  'this-month': 'This month',
  'last-month': 'Last month',
  'this-week': 'This week',
  'last-week': 'Last week',
  'this-year': 'This year',
  date: 'Pick a date',
  custom: 'Custom range',
};

/** The period the API uses when no range is given (Section 7). */
export const DEFAULT_PERIOD: Period = 'this-month';

export function periodRange(period: Period, today: CalendarDate): DateRangeDto {
  switch (period) {
    case 'today':
      return { from: today, to: today };
    case 'this-month':
      return { from: startOfMonth(today), to: endOfMonth(today) };
    case 'last-month': {
      const lastMonth = addDays(startOfMonth(today), -1);
      return { from: startOfMonth(lastMonth), to: endOfMonth(lastMonth) };
    }
    case 'this-week':
      return { from: startOfWeek(today), to: endOfWeek(today) };
    case 'last-week': {
      const lastWeek = addDays(startOfWeek(today), -7);
      return { from: lastWeek, to: endOfWeek(lastWeek) };
    }
    case 'this-year': {
      const year = today.slice(0, 4);
      return { from: `${year}-01-01`, to: `${year}-12-31` };
    }
  }
}

/**
 * Which quick choice a range is: a preset, one other day ("date"), or "custom". No range at all
 * is the default period.
 */
export function periodOf(
  range: { from?: string | undefined; to?: string | undefined },
  today: CalendarDate,
): Period | OtherChoice {
  if (!range.from && !range.to) return DEFAULT_PERIOD;
  const preset = PERIODS.find((period) => {
    const candidate = periodRange(period, today);
    return candidate.from === range.from && candidate.to === range.to;
  });
  if (preset) return preset;
  return range.from && range.from === range.to ? 'date' : 'custom';
}
