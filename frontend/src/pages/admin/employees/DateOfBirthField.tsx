import Box from '@mui/material/Box';
import FormHelperText from '@mui/material/FormHelperText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

/** The youngest someone can be when added, matching the server's rule (DEC-082). */
const MIN_AGE_YEARS = 16;
const OLDEST_YEAR = 1940;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

/** Only years a working adult can have been born in, newest first. */
export function yearChoices(currentYear: number): number[] {
  const newest = currentYear - MIN_AGE_YEARS;
  return Array.from({ length: newest - OLDEST_YEAR + 1 }, (_, index) => newest - index);
}

interface Parts {
  day: string;
  month: string;
  year: string;
}

const pad = (value: string) => value.padStart(2, '0');

function partsOf(value: unknown): Parts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof value === 'string' ? value : '');
  return match
    ? { year: match[1] ?? '', month: String(Number(match[2])), day: String(Number(match[3])) }
    : { day: '', month: '', year: '' };
}

/**
 * Nothing chosen is "not given" (it is optional). A complete choice is the date. Anything in
 * between is kept as text the form refuses ("Enter a valid date"), so a half-chosen date is never
 * saved by mistake.
 */
function valueOf({ day, month, year }: Parts): string {
  if (!day && !month && !year) return '';
  return `${year || '----'}-${month ? pad(month) : '--'}-${day ? pad(day) : '--'}`;
}

/**
 * DEC-082: a date of birth as three short lists, Day, Month and Year: the usual pattern for a
 * date someone knows by heart, quicker than paging back decades in a calendar. The years start 16
 * years ago, so a date in the future or a child's can never be picked.
 */
export function DateOfBirthField<T extends FieldValues>({
  control,
  name,
}: {
  control: Control<T>;
  name: FieldPath<T>;
}) {
  const { field, fieldState } = useController({ control, name });
  const [parts, setParts] = useState<Parts>(() => partsOf(field.value));
  const years = yearChoices(new Date().getFullYear());

  // A form reset (or a different employee) brings a new value in: follow it while rendering,
  // React's way of keeping state in step with a changed input.
  const [seen, setSeen] = useState<unknown>(field.value);
  if (field.value !== seen) {
    setSeen(field.value);
    if (field.value !== valueOf(parts)) setParts(partsOf(field.value));
  }

  const change = (part: keyof Parts, value: string) => {
    const next = { ...parts, [part]: value };
    setParts(next);
    field.onChange(valueOf(next));
  };

  const list = (label: string, part: keyof Parts, width: number, items: [string, string][]) => (
    <TextField
      select
      label={label}
      value={parts[part]}
      onChange={(event) => change(part, event.target.value)}
      onBlur={field.onBlur}
      error={fieldState.invalid}
      sx={{ width }}
    >
      <MenuItem value="">
        <em>—</em>
      </MenuItem>
      {items.map(([value, text]) => (
        <MenuItem key={value} value={value}>
          {text}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <Box role="group" aria-labelledby="date-of-birth-label">
      <Typography id="date-of-birth-label" variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
        Date of birth (optional)
      </Typography>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        {list(
          'Day',
          'day',
          96,
          DAYS.map((day) => [String(day), String(day)]),
        )}
        {list(
          'Month',
          'month',
          160,
          MONTHS.map((month, index) => [String(index + 1), month]),
        )}
        {list(
          'Year',
          'year',
          120,
          years.map((year) => [String(year), String(year)]),
        )}
      </Box>
      <FormHelperText error={fieldState.invalid}>
        {fieldState.error?.message ?? 'For example 23 April 1995. Leave all three empty to skip.'}
      </FormHelperText>
    </Box>
  );
}
