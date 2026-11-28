import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import type { EntryData, EntryInput } from '@matz/shared';
import { minutesToHours } from '@matz/shared';
import type { Control } from 'react-hook-form';
import { primaryTint } from '../../app/theme';
import { FormTextField } from '../../components/forms/fields';
import { formatHours } from '../../utils/format/format';
import { QUICK_DURATIONS, durationLabel, endAfter } from './entry-times';

/**
 * Start and end time, the quick "+15m … +2h" choices for the end, and the hours the server will
 * calculate from them (EMP09). Hours are never typed.
 */
export function TimeRangeFields({
  control,
  startTime,
  minutes,
  onPickEnd,
}: {
  control: Control<EntryInput, unknown, EntryData>;
  startTime: string;
  /** The length of the entry, or null until the start and end times make sense. */
  minutes: number | null;
  onPickEnd: (endTime: string) => void;
}) {
  const quickDurations = QUICK_DURATIONS.filter(
    (duration) => endAfter(startTime, duration) !== null,
  );

  return (
    <Box>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 1.5, sm: 2 },
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: '180px 180px' },
        }}
      >
        <FormTextField
          control={control}
          name="startTime"
          label="Start time"
          type="time"
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
        />
        <FormTextField
          control={control}
          name="endTime"
          label="End time"
          type="time"
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
        />
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.5 }}>
        {quickDurations.map((duration) => (
          <Chip
            key={duration}
            label={`+${durationLabel(duration)}`}
            aria-label={`End ${durationLabel(duration)} after the start`}
            variant="outlined"
            onClick={() => {
              const end = endAfter(startTime, duration);
              if (end) onPickEnd(end);
            }}
          />
        ))}
        <Typography
          role="status"
          aria-live="polite"
          sx={[
            { ml: { sm: 'auto' } },
            minutes === null
              ? { color: 'text.secondary', fontSize: '0.875rem' }
              : {
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 999,
                  fontWeight: 700,
                  color: 'primary.main',
                  bgcolor: primaryTint(0.1),
                  fontVariantNumeric: 'tabular-nums',
                },
          ]}
        >
          {minutes === null
            ? 'Hours are calculated from the start and end time.'
            : `${formatHours(minutesToHours(minutes))}`}
        </Typography>
      </Box>
    </Box>
  );
}
