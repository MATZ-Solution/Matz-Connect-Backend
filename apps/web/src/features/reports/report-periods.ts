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
export const PERIODS = ['this-month', 'last-month', 'this-week', 'last-week', 'this-year'] as const;
export type Period = (typeof PERIODS)[number];

export const PERIOD_LABELS: Readonly<Record<Period | 'custom', string>> = {
  'this-month': 'This month',
  'last-month': 'Last month',
  'this-week': 'This week',
  'last-week': 'Last week',
  'this-year': 'This year',
  custom: 'Custom range',
};

/** The period the API uses when no range is given (Section 7). */
export const DEFAULT_PERIOD: Period = 'this-month';

export function periodRange(period: Period, today: CalendarDate): DateRangeDto {
  switch (period) {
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

/** Which quick choice a range is, or "custom"; no range at all is the default period. */
export function periodOf(
  range: { from?: string | undefined; to?: string | undefined },
  today: CalendarDate,
): Period | 'custom' {
  if (!range.from && !range.to) return DEFAULT_PERIOD;
  return (
    PERIODS.find((period) => {
      const candidate = periodRange(period, today);
      return candidate.from === range.from && candidate.to === range.to;
    }) ?? 'custom'
  );
}
