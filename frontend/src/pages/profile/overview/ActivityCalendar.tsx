import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  addDays,
  startOfWeek,
  type CalendarDate,
  type DateRangeDto,
  type ProfileDayDto,
  type ProfileDto,
} from '@matz/shared';
import { PRIMARY_COLOUR, primaryTint } from '../../../app/theme';
import { LocalDataTable, type LocalColumn } from '../../../components/data/LocalDataTable';
import { formatCalendarDate, formatHours, formatLeaveDays } from '../../../utils/format/format';
import { ReportCard } from '../../reports/components/ReportCard';
import { shortDate } from '../profile-format';

/** The legend keeps small squares; the calendar itself grows when there are few weeks to show. */
const LEGEND_CELL = 14;
const GAP = 3;
const WEEKDAYS_PER_WEEK = 5;
/** Worked hours in a day, in steps, each darker than the last: one hue, light to dark. */
const STEPS = [
  { upTo: 2, alpha: 0.4 },
  { upTo: 4, alpha: 0.55 },
  { upTo: 6, alpha: 0.7 },
  { upTo: 8, alpha: 0.85 },
  { upTo: Infinity, alpha: 1 },
] as const;
/** A month is a handful of columns, so its squares are big; a year is many, so they are small. */
const cellSize = (weeks: number) => (weeks <= 8 ? 32 : weeks <= 20 ? 18 : 12);
/** The day of the month is written in the square while the squares are big enough to hold it. */
const NUMBERED_UP_TO_WEEKS = 20;
const DARK_FROM_ALPHA = 0.7;
const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

interface Cell {
  date: CalendarDate;
  weekday: boolean;
  worked: number;
  leave: number;
}

/** Weeks as columns, Monday to Sunday down each, from the period's start to where it stands (D05). */
function buildWeeks(
  range: DateRangeDto,
  asOf: CalendarDate,
  days: readonly ProfileDayDto[],
): (Cell | null)[][] {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const weeks: (Cell | null)[][] = [];
  for (let monday = startOfWeek(range.from); monday <= asOf; monday = addDays(monday, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, index) => {
        const date = addDays(monday, index);
        if (date < range.from || date > asOf) return null;
        const day = byDate.get(date);
        return {
          date,
          weekday: index < WEEKDAYS_PER_WEEK,
          worked: day?.workedHours ?? 0,
          leave: day?.leaveHours ?? 0,
        };
      }),
    );
  }
  return weeks;
}

function describe(cell: Cell): string {
  const date = formatCalendarDate(cell.date);
  if (cell.worked > 0) return `${date}: ${formatHours(cell.worked)} worked`;
  if (cell.leave > 0) return `${date}: Leave/Off`;
  return `${date}: ${cell.weekday ? 'nothing logged' : 'weekend'}`;
}

const cellAlpha = (cell: Cell) =>
  (STEPS.find((candidate) => cell.worked <= candidate.upTo) ?? STEPS[0]).alpha;

/** Hours by depth of one hue; leave is hatched and a missed weekday dashed, so none rests on colour. */
function cellStyle(cell: Cell) {
  if (cell.worked > 0) {
    return { bgcolor: primaryTint(cellAlpha(cell)) };
  }
  if (cell.leave > 0) {
    return {
      border: 1,
      borderColor: 'text.secondary',
      backgroundImage: 'repeating-linear-gradient(45deg, currentColor 0 2px, transparent 2px 5px)',
      color: 'text.secondary',
    };
  }
  return cell.weekday
    ? { border: '1px dashed', borderColor: 'divider' }
    : { bgcolor: 'action.hover' };
}

/** The day of the month, readable on whatever the square is filled with. */
function dayNumberStyle(cell: Cell, size: number) {
  const onDark = cell.worked > 0 && cellAlpha(cell) >= DARK_FROM_ALPHA;
  return {
    fontSize: size >= 28 ? '0.7rem' : '0.56rem',
    lineHeight: 1,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: onDark ? 'common.white' : cell.weekday ? 'text.primary' : 'text.secondary',
    // Over the leave hatching, the number sits on a small plain patch.
    ...(cell.worked === 0 &&
      cell.leave > 0 && { bgcolor: 'background.paper', borderRadius: '2px', px: '2px' }),
  };
}

function Square({ sx }: { sx: object }) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        display: 'inline-block',
        width: LEGEND_CELL,
        height: LEGEND_CELL,
        borderRadius: '3px',
        ...sx,
      }}
    />
  );
}

function Legend() {
  return (
    <Box
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mt: 1.5 }}
      aria-hidden
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Fewer hours
        </Typography>
        {STEPS.map((step) => (
          <Square key={step.upTo} sx={{ bgcolor: primaryTint(step.alpha) }} />
        ))}
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          More
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Square sx={cellStyle({ date: '', weekday: true, worked: 0, leave: 1 })} />
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Leave/Off
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Square sx={cellStyle({ date: '', weekday: true, worked: 0, leave: 0 })} />
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Nothing logged
        </Typography>
      </Box>
    </Box>
  );
}

const dayColumns: LocalColumn<ProfileDayDto>[] = [
  {
    id: 'date',
    header: 'Date',
    sortValue: (day) => day.date,
    render: (day) => formatCalendarDate(day.date),
  },
  {
    id: 'worked',
    header: 'Worked hours',
    align: 'right',
    sortValue: (day) => day.workedHours,
    render: (day) => formatHours(day.workedHours),
  },
  {
    id: 'leave',
    header: 'Leave/Off (not worked)',
    align: 'right',
    sortValue: (day) => day.leaveHours,
    render: (day) => formatLeaveDays(day.leaveHours),
  },
];

/**
 * Every day of the period as a small square, so a person's rhythm and any gaps show at a glance.
 * The days that have entries are also listed in a table under it (UI08).
 */
export function ActivityCalendar({ profile }: { profile: ProfileDto }) {
  const { range, asOf, days } = profile;
  const weeks = buildWeeks(range, asOf, days);
  const size = cellSize(weeks.length);
  const numbered = weeks.length <= NUMBERED_UP_TO_WEEKS;
  const label = `Worked hours on each day from ${formatCalendarDate(range.from)} to ${formatCalendarDate(asOf)}`;

  return (
    <ReportCard
      title="Day by day"
      description="Each square is a day; a darker square is more worked hours."
      chart={
        weeks.length === 0 ? null : (
          <Box sx={{ '--cell': `${size}px` }}>
            <Box sx={{ display: 'flex', gap: `${GAP}px`, overflowX: 'auto', pb: 1 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px`, pr: 0.5 }}>
                <Box sx={{ height: 'var(--cell)' }} />
                {DAY_LABELS.map((day, index) => (
                  <Typography
                    key={index}
                    variant="caption"
                    aria-hidden
                    sx={{
                      height: 'var(--cell)',
                      lineHeight: 'var(--cell)',
                      color: 'text.secondary',
                    }}
                  >
                    {day}
                  </Typography>
                ))}
              </Box>
              <Box
                role="img"
                aria-label={label}
                sx={{ display: 'flex', gap: `${GAP}px`, minWidth: 'max-content' }}
              >
                {weeks.map((week, weekIndex) => {
                  const first = week.find((cell) => cell !== null);
                  const startsMonth =
                    weekIndex === 0 || week.some((cell) => cell?.date.endsWith('-01'));
                  return (
                    <Box
                      key={week.find(Boolean)?.date ?? weekIndex}
                      sx={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}
                    >
                      <Typography
                        variant="caption"
                        aria-hidden
                        sx={{
                          height: 'var(--cell)',
                          width: 'var(--cell)',
                          lineHeight: 'var(--cell)',
                          overflow: 'visible',
                          whiteSpace: 'nowrap',
                          color: 'text.secondary',
                        }}
                      >
                        {startsMonth && first ? shortDate(first.date).split(' ')[1] : ''}
                      </Typography>
                      {week.map((cell, index) =>
                        cell ? (
                          <Box
                            key={cell.date}
                            title={describe(cell)}
                            sx={{
                              width: 'var(--cell)',
                              height: 'var(--cell)',
                              borderRadius: '3px',
                              display: 'grid',
                              placeItems: 'center',
                              '@media (prefers-reduced-motion: no-preference)': {
                                transition: 'transform 120ms ease, box-shadow 120ms ease',
                              },
                              '&:hover': {
                                boxShadow: `0 0 0 2px var(--mui-palette-background-paper), 0 0 0 3.5px ${PRIMARY_COLOUR}`,
                                '@media (prefers-reduced-motion: no-preference)': {
                                  transform: 'scale(1.25)',
                                },
                              },
                              ...cellStyle(cell),
                            }}
                          >
                            {numbered && (
                              <Box component="span" sx={dayNumberStyle(cell, size)}>
                                {Number(cell.date.slice(8))}
                              </Box>
                            )}
                          </Box>
                        ) : (
                          <Box key={index} sx={{ width: 'var(--cell)', height: 'var(--cell)' }} />
                        ),
                      )}
                    </Box>
                  );
                })}
              </Box>
            </Box>
            <Legend />
          </Box>
        )
      }
    >
      {days.length > 0 && (
        <LocalDataTable
          caption="Hours on each day"
          columns={dayColumns}
          rows={days}
          getRowId={(day) => day.date}
          emptyMessage="No entries in this period."
          defaultSort="-date"
        />
      )}
    </ReportCard>
  );
}
