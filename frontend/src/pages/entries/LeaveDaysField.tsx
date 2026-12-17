import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import Box from '@mui/material/Box';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { LEAVE_POLICY } from '@matz/shared';
import { useEffect, type KeyboardEvent } from 'react';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { primaryTint } from '../../app/theme';

const MIN_DAYS = 1;

const label = (days: number) => (days === 1 ? '1 day' : `${days} days`);

/**
 * DEC-083: days of Leave/Off, chosen with two arrows: the right one adds a day, the left one
 * takes one away, from 1 to 30. The arrow keys do the same while either arrow has focus.
 */
export function LeaveDaysField<T extends FieldValues>({
  control,
  name,
}: {
  control: Control<T>;
  name: FieldPath<T>;
}) {
  const { field, fieldState } = useController({ control, name });
  const parsed = Number(field.value);
  const days = Number.isInteger(parsed) && parsed >= MIN_DAYS ? parsed : MIN_DAYS;

  // An empty field becomes 1 day the moment Leave/Off is chosen, so the form always holds a number.
  useEffect(() => {
    if (Number(field.value) !== days) field.onChange(days);
  }, [days, field]);

  const set = (next: number) =>
    field.onChange(Math.min(LEAVE_POLICY.maxDays, Math.max(MIN_DAYS, next)));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      set(days + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      set(days - 1);
    }
  };

  return (
    <Box role="group" aria-labelledby="leave-days-label">
      <Typography id="leave-days-label" variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
        How many days
      </Typography>
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 1,
          px: 0.5,
          py: 0.5,
          border: 1,
          borderColor: fieldState.invalid ? 'error.main' : primaryTint(0.35),
          borderRadius: 999,
        }}
      >
        <IconButton
          aria-label="One day fewer"
          onClick={() => set(days - 1)}
          onKeyDown={onKeyDown}
          disabled={days <= MIN_DAYS}
          color="primary"
        >
          <ChevronLeftRounded />
        </IconButton>
        <Typography
          role="status"
          aria-live="polite"
          sx={{
            minWidth: 72,
            textAlign: 'center',
            fontWeight: 700,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {label(days)}
        </Typography>
        <IconButton
          aria-label="One day more"
          onClick={() => set(days + 1)}
          onKeyDown={onKeyDown}
          disabled={days >= LEAVE_POLICY.maxDays}
          color="primary"
        >
          <ChevronRightRounded />
        </IconButton>
      </Box>
      <FormHelperText error={fieldState.invalid}>
        {fieldState.error?.message ??
          `Leave is taken in whole days, starting today, up to ${LEAVE_POLICY.maxDays}.`}
      </FormHelperText>
    </Box>
  );
}
