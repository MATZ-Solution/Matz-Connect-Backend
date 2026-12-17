import CakeOutlined from '@mui/icons-material/CakeOutlined';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import { useState } from 'react';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

const ISO_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

/**
 * DEC-088: what is typed or pasted, as DD/MM/YYYY. Digits only; the slashes go in by themselves.
 * "1/4/1995" and a pasted "1995-04-01" both become "01/04/1995".
 */
export function formatDateOfBirthInput(text: string): string {
  const iso = ISO_DATE.exec(text.trim());
  if (iso) {
    const [, year = '', month = '', day = ''] = iso;
    return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
  }
  const parts = text.split(/\D+/);
  // A day or month typed as one digit and closed with a separator is padded: "1/" is the 1st.
  const digits = parts
    .map((part, index) => {
      if (index > 1 || parts.length === 1) return part;
      const closed = index < parts.length - 1;
      return closed && part.length === 1 ? `0${part}` : part;
    })
    .join('')
    .slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

/**
 * The form's value: YYYY-MM-DD once the date is whole, empty when cleared (it is optional), otherwise
 * what was typed, so a half-typed date is refused rather than lost.
 */
export function dateOfBirthValue(display: string): string {
  const whole = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display);
  return whole ? `${whole[3]}-${whole[2]}-${whole[1]}` : display;
}

/** A stored YYYY-MM-DD shown as DD/MM/YYYY. */
export function dateOfBirthDisplay(value: string | null | undefined): string {
  return value ? formatDateOfBirthInput(value) : '';
}

/**
 * DEC-088: a date of birth in one box. Typing eight digits is quicker than three lists or paging a
 * calendar back decades, and the number keyboard opens on phones. The age limits are the shared
 * rule's, counted from today, so the box never needs a year range updated.
 */
export function DateOfBirthField<T extends FieldValues>({
  control,
  name,
}: {
  control: Control<T>;
  name: Path<T>;
}) {
  const { field, fieldState } = useController({ control, name });
  const value = (field.value as string | null | undefined) ?? '';
  const [text, setText] = useState(() => dateOfBirthDisplay(value));
  // A value set from outside (a reset, or the record loading) replaces what is shown.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== dateOfBirthValue(text)) setText(dateOfBirthDisplay(value));
  }

  return (
    <TextField
      label="Date of birth (optional)"
      name={field.name}
      inputRef={field.ref}
      value={text}
      placeholder="DD/MM/YYYY"
      autoComplete="off"
      onChange={(event) => {
        const display = formatDateOfBirthInput(event.target.value);
        setText(display);
        const next = dateOfBirthValue(display);
        setSeen(next);
        field.onChange(next);
      }}
      onBlur={field.onBlur}
      error={fieldState.invalid}
      helperText={fieldState.error?.message ?? 'Day, month and year, for example 23/04/1995.'}
      fullWidth
      slotProps={{
        htmlInput: { inputMode: 'numeric', maxLength: 10 },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <CakeOutlined fontSize="small" sx={{ color: 'text.secondary' }} />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
