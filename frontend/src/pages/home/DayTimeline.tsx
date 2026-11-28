import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { ENTRY_TYPE_LABELS, minutesSinceMidnight, type LogEntryDto } from '@matz/shared';
import { formatTimeRange } from '../../utils/format/format';
import { useEntryTypeColour } from '../reports/chart-colours';

const HOUR = 60;
/** The line always covers a normal working day, and stretches for entries outside it. */
const DAY_START = 9 * HOUR;
const DAY_END = 18 * HOUR;
const TICKS = 4;

const twoDigits = (value: number) => String(value).padStart(2, '0');
const clock = (minutes: number) => `${twoDigits(Math.floor(minutes / HOUR))}:00`;

/**
 * The day's entries as coloured blocks on a line, so gaps show at a glance. Each block takes its
 * entry type's chart colour. It repeats the list below it, which carries the same information in
 * text, so it is hidden from screen readers (UI08).
 */
export function DayTimeline({ entries }: { entries: readonly LogEntryDto[] }) {
  const colourFor = useEntryTypeColour();
  const from =
    Math.floor(
      Math.min(DAY_START, ...entries.map((e) => minutesSinceMidnight(e.startTime))) / HOUR,
    ) * HOUR;
  const to =
    Math.ceil(Math.max(DAY_END, ...entries.map((e) => minutesSinceMidnight(e.endTime))) / HOUR) *
    HOUR;
  const percent = (minutes: number) => ((minutes - from) / (to - from)) * 100;
  const ticks = Array.from(
    { length: TICKS },
    (_, index) => Math.round((from + ((to - from) * index) / (TICKS - 1)) / HOUR) * HOUR,
  );

  return (
    <Box aria-hidden>
      <Box
        sx={{
          position: 'relative',
          height: 20,
          borderRadius: 1,
          overflow: 'hidden',
          bgcolor: 'action.hover',
        }}
      >
        {entries.map((entry) => {
          const start = percent(minutesSinceMidnight(entry.startTime));
          const end = percent(minutesSinceMidnight(entry.endTime));
          return (
            <Box
              key={entry.id}
              title={`${formatTimeRange(entry.startTime, entry.endTime)} · ${entry.category?.name ?? ENTRY_TYPE_LABELS[entry.entryType]}`}
              sx={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${start}%`,
                width: `${end - start}%`,
                bgcolor: colourFor(entry.entryType),
                borderRight: 2,
                borderColor: 'background.paper',
              }}
            />
          );
        })}
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
        {ticks.map((tick) => (
          <Typography key={tick} variant="caption" sx={{ color: 'text.secondary' }}>
            {clock(tick)}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}
