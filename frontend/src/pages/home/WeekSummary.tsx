import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  addDays,
  formatDuration,
  startOfWeek,
  type CalendarDate,
  type LogEntryDto,
} from '@matz/shared';
import { useOwnEntriesBetween } from '../../api/hooks/entries.api';
import { PRIMARY_COLOUR } from '../../app/theme';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Monday up to today, each with the minutes logged on it. */
function weekDays(today: CalendarDate, entries: readonly LogEntryDto[]) {
  const monday = startOfWeek(today);
  const days: { name: string; date: CalendarDate; minutes: number }[] = [];
  for (const [index, name] of DAY_NAMES.entries()) {
    const date = addDays(monday, index);
    if (date > today) break;
    const minutes = entries
      .filter((entry) => entry.date === date)
      .reduce((sum, entry) => sum + entry.minutes, 0);
    days.push({ name, date, minutes });
  }
  return days;
}

/** DEC-046: this week at a glance, under Today. Left out until the entries have loaded. */
export function WeekSummary({ today }: { today: CalendarDate }) {
  const entries = useOwnEntriesBetween(startOfWeek(today), today);
  if (!entries.data) return null;

  const days = weekDays(today, entries.data.data);
  const total = days.reduce((sum, day) => sum + day.minutes, 0);
  const longest = Math.max(...days.map((day) => day.minutes), 1);
  const count = entries.data.meta.totalItems;

  return (
    <Paper
      component="section"
      aria-labelledby="this-week"
      variant="outlined"
      sx={{ mt: 3, p: { xs: 2, sm: 2.5 } }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 1.5, mb: 1.5 }}>
        <Typography id="this-week" variant="h2">
          This week
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          {formatDuration(total)} in {count} {count === 1 ? 'entry' : 'entries'}
        </Typography>
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
        {days.map((day) => (
          <Box
            component="li"
            key={day.date}
            sx={{
              display: 'grid',
              gridTemplateColumns: '6.5rem minmax(0, 1fr) 5.5rem',
              alignItems: 'center',
              gap: 1.5,
            }}
          >
            <Typography sx={{ fontWeight: day.date === today ? 700 : 400 }}>{day.name}</Typography>
            {/* The bar only repeats the figure beside it. */}
            <Box aria-hidden sx={{ height: 8, borderRadius: 4, bgcolor: 'action.hover' }}>
              <Box
                sx={{
                  height: '100%',
                  borderRadius: 4,
                  bgcolor: PRIMARY_COLOUR,
                  width: `${(day.minutes / longest) * 100}%`,
                }}
              />
            </Box>
            <Typography sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              {formatDuration(day.minutes)}
            </Typography>
          </Box>
        ))}
      </Box>
    </Paper>
  );
}
