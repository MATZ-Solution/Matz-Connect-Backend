import {
  ENTRY_TYPES,
  addDays,
  isWorkedTime,
  minutesToHours,
  startOfWeek,
  type CalendarDate,
  type DateRangeDto,
  type EntryType,
  type ProfileDayDto,
  type ProfileWeekDto,
} from '@matz/shared';

/** Minutes logged on one day under one entry type: the grain every profile figure is built from. */
export interface DayTypeRow {
  date: CalendarDate;
  entryType: EntryType;
  minutes: number;
}

const MS_PER_DAY = 86_400_000;
const SATURDAY = 6;
const SUNDAY = 0;

const utc = (date: CalendarDate) => Date.parse(`${date}T00:00:00Z`);
const daysBetween = (from: CalendarDate, to: CalendarDate) =>
  Math.round((utc(to) - utc(from)) / MS_PER_DAY);

/**
 * The part of a period that has happened: figures stop at today, so a month half over is not read
 * as a month of missing work. Null when the period has not begun.
 */
export function elapsedRange(range: DateRangeDto, today: CalendarDate): DateRangeDto | null {
  const to = range.to < today ? range.to : today;
  return range.from > to ? null : { from: range.from, to };
}

/** The stretch of the same length that ends the day before, to compare a person with themselves. */
export function previousRangeOf(range: DateRangeDto): DateRangeDto {
  const length = daysBetween(range.from, range.to) + 1;
  return { from: addDays(range.from, -length), to: addDays(range.from, -1) };
}

const isWeekday = (date: CalendarDate) =>
  ![SUNDAY, SATURDAY].includes(new Date(utc(date)).getUTCDay());

/** Monday to Friday days in a range: what the days someone logged are set against. */
export function countWeekdays(from: CalendarDate, to: CalendarDate): number {
  let count = 0;
  for (let date = from; date <= to; date = addDays(date, 1)) if (isWeekday(date)) count += 1;
  return count;
}

/**
 * How many different Monday to Friday days the rows fall on. Only weekdays count, so days logged
 * can never pass the weekdays it is set against, however often someone works a weekend.
 */
export function countWeekdayDates(rows: readonly { date: CalendarDate }[]): number {
  return new Set(rows.map((row) => row.date).filter(isWeekday)).size;
}

/** The Monday of every week a range touches (D05), including weeks with no entries. */
export function weekStarts(from: CalendarDate, to: CalendarDate): CalendarDate[] {
  const starts: CalendarDate[] = [];
  for (let week = startOfWeek(from); week <= to; week = addDays(week, 7)) starts.push(week);
  return starts;
}

const emptyMinutes = (): Record<EntryType, number> =>
  Object.fromEntries(ENTRY_TYPES.map((type) => [type, 0])) as Record<EntryType, number>;

function toHours(minutesByType: Record<EntryType, number>): Record<EntryType, number> {
  return Object.fromEntries(
    ENTRY_TYPES.map((type) => [type, minutesToHours(minutesByType[type])]),
  ) as Record<EntryType, number>;
}

/** Hours per entry type across all the rows. */
export function hoursByType(rows: readonly DayTypeRow[]): Record<EntryType, number> {
  const minutes = emptyMinutes();
  for (const row of rows) minutes[row.entryType] += row.minutes;
  return toHours(minutes);
}

/** Each day's worked hours and leave hours, kept apart because Leave/Off is not worked (D17). */
export function bucketDays(rows: readonly DayTypeRow[]): ProfileDayDto[] {
  const days = new Map<CalendarDate, { worked: number; leave: number }>();
  for (const row of rows) {
    const day = days.get(row.date) ?? { worked: 0, leave: 0 };
    if (isWorkedTime(row.entryType)) day.worked += row.minutes;
    else day.leave += row.minutes;
    days.set(row.date, day);
  }
  return [...days]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, day]) => ({
      date,
      workedHours: minutesToHours(day.worked),
      leaveHours: minutesToHours(day.leave),
    }));
}

/** Hours per type for every Monday-to-Sunday week of the range, with a row for empty weeks too. */
export function bucketWeeks(rows: readonly DayTypeRow[], range: DateRangeDto): ProfileWeekDto[] {
  const weeks = new Map(weekStarts(range.from, range.to).map((week) => [week, emptyMinutes()]));
  for (const row of rows) {
    const week = weeks.get(startOfWeek(row.date));
    if (week) week[row.entryType] += row.minutes;
  }
  return [...weeks].map(([weekStart, minutes]) => ({ weekStart, hoursByType: toHours(minutes) }));
}
