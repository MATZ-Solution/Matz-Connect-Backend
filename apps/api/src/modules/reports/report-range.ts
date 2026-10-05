import { endOfMonth, startOfMonth, type CalendarDate, type DateRangeDto } from '@matz/shared';

/** A missing end of the range means "this month", worked out in the company timezone (Section 7, D05). */
export function resolveReportRange(
  query: { from?: CalendarDate | undefined; to?: CalendarDate | undefined },
  today: CalendarDate,
): DateRangeDto {
  const from = query.from ?? startOfMonth(query.to ?? today);
  const to = query.to ?? endOfMonth(query.from ?? today);
  return { from, to };
}
