import {
  STANDARD_DAY_HOURS,
  addDays,
  startOfWeek,
  type CalendarDate,
  type DateRangeDto,
  type ProfileDayDto,
} from '@matz/shared';

export interface BurndownPoint {
  date: CalendarDate;
  /** Hours that would be left at the end of this day if the work were spread evenly. */
  ideal: number;
  /** Hours actually left at the end of this day; null for days that have not happened yet. */
  remaining: number | null;
}

export interface Burndown {
  /** Monday to Friday days in the whole period. */
  weekdays: number;
  leaveHours: number;
  /** The work to burn down: a standard day for each weekday, less leave taken. */
  targetHours: number;
  workedHours: number;
  remainingHours: number;
  /** Hours worked beyond the target. */
  extraHours: number;
  /** Ideal less actual remaining, as of the last day that has happened: positive is ahead. */
  aheadHours: number;
  points: BurndownPoint[];
}

const DAY_MINUTES = STANDARD_DAY_HOURS * 60;
const minutesOf = (hours: number) => Math.round(hours * 60);

/** D05: weeks start on Monday, so the first five days of a week are the weekdays. */
const isWeekday = (date: CalendarDate) => date < addDays(startOfWeek(date), 5);

/**
 * The burndown of a period (DEC-041): the hours still to be logged against a standard working
 * month, falling as work is logged, beside the even line it would follow. Everything is added up
 * in whole minutes. It uses only what is already logged: no extra input is asked of anyone.
 */
export function buildBurndown({
  range,
  asOf,
  days,
}: {
  range: DateRangeDto;
  asOf: CalendarDate;
  days: readonly ProfileDayDto[];
}): Burndown {
  const dates: CalendarDate[] = [];
  for (let date = range.from; date <= range.to; date = addDays(date, 1)) dates.push(date);
  const byDate = new Map(days.map((day) => [day.date, day]));
  const weekdays = dates.filter(isWeekday).length;

  // Leave only takes back hours that were expected: weekdays, at most one standard day each.
  const leaveMinutes = dates.filter(isWeekday).reduce((total, date) => {
    return total + Math.min(DAY_MINUTES, minutesOf(byDate.get(date)?.leaveHours ?? 0));
  }, 0);
  const targetMinutes = Math.max(0, weekdays * DAY_MINUTES - leaveMinutes);

  let weekdaysPassed = 0;
  let workedMinutes = 0;
  let idealAsOf = targetMinutes;
  let remainingAsOf = targetMinutes;
  const points = dates.map((date): BurndownPoint => {
    if (isWeekday(date)) weekdaysPassed += 1;
    // Whole minutes, so the even line has no fractions of a minute in it.
    const ideal = weekdays ? Math.round(targetMinutes * (1 - weekdaysPassed / weekdays)) : 0;
    if (date > asOf) return { date, ideal: ideal / 60, remaining: null };

    workedMinutes += minutesOf(byDate.get(date)?.workedHours ?? 0);
    idealAsOf = ideal;
    remainingAsOf = Math.max(0, targetMinutes - workedMinutes);
    return { date, ideal: ideal / 60, remaining: remainingAsOf / 60 };
  });

  return {
    weekdays,
    leaveHours: leaveMinutes / 60,
    targetHours: targetMinutes / 60,
    workedHours: workedMinutes / 60,
    remainingHours: remainingAsOf / 60,
    extraHours: Math.max(0, workedMinutes - targetMinutes) / 60,
    aheadHours: (idealAsOf - remainingAsOf) / 60,
    points,
  };
}
