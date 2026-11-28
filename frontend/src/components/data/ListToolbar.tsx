import SearchRounded from '@mui/icons-material/SearchRounded';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useEffect, useState, type ReactNode } from 'react';
import type { Option } from '@matz/shared';
import { inputIcon } from '../forms/input-icons';

const SEARCH_DELAY_MS = 300;

/** Search box that updates the list after the user pauses typing. */
export function SearchField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);

  // When the URL changes from elsewhere (back button, a filter reset), show its value.
  // Adjusting state during render avoids an extra effect-driven render pass.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setText(value);
  }

  useEffect(() => {
    if (text === value) return undefined;
    const timer = setTimeout(() => onChange(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);

  return (
    <TextField
      size="small"
      label={label}
      value={text}
      onChange={(event) => setText(event.target.value)}
      type="search"
      sx={{ minWidth: { xs: '100%', sm: 260 } }}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchRounded fontSize="small" />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

/**
 * Shows "All" in an unfiltered dropdown instead of an empty-looking box, so it is clear that
 * nothing is being filtered out.
 */
export const SHOW_ALL_CHOICE = {
  select: { displayEmpty: true },
  inputLabel: { shrink: true },
} as const;

/** A filter dropdown with an "All" choice. */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
}) {
  return (
    <TextField
      select
      size="small"
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      slotProps={SHOW_ALL_CHOICE}
      sx={{ minWidth: { xs: '100%', sm: 160 } }}
    >
      <MenuItem value="">All</MenuItem>
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

/** A date filter; an empty value means "no limit". */
export function DateFilter({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
}) {
  const icon = inputIcon('date');
  return (
    <TextField
      type="date"
      size="small"
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{ minWidth: { xs: '100%', sm: 160 }, ...icon?.sx }}
      slotProps={{
        inputLabel: { shrink: true },
        htmlInput: { min, max },
        input: { endAdornment: icon?.adornment },
      }}
    />
  );
}

/** The From and To dates of a filter, where "To" cannot be set before "From". */
export function DateRangeFilter({
  from,
  to,
  onFromChange,
  onToChange,
}: {
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
}) {
  return (
    <>
      <DateFilter label="From" value={from} onChange={onFromChange} />
      <DateFilter label="To" value={to} min={from || undefined} onChange={onToChange} />
    </>
  );
}

export function ListToolbar({
  children,
  pairsOnPhone = false,
}: {
  children: ReactNode;
  /** Two filters to a row on a phone, where each is short enough. */
  pairsOnPhone?: boolean;
}) {
  return (
    <Stack
      direction="row"
      sx={[
        {
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 2,
          p: 2,
          borderBottom: 1,
          borderColor: 'divider',
        },
        pairsOnPhone && {
          display: { xs: 'grid', sm: 'flex' },
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: { xs: 1.5, sm: 2 },
          p: { xs: 1.5, sm: 2 },
          '& > .MuiFormControl-root': { minWidth: { xs: 0, sm: 160 } },
          '& > .MuiButton-root': { gridColumn: '1 / -1' },
          // Tighter, so a whole date fits in half a narrow phone.
          '& input[type="date"]': { pl: { xs: 1.25, sm: 1.75 }, pr: { xs: 0, sm: 1.75 } },
          '& .MuiInputBase-adornedEnd': { pr: { xs: 0.25, sm: 1.75 } },
          '& .MuiInputAdornment-root': { ml: { xs: 0, sm: 1 } },
          '& .MuiInputAdornment-root .MuiIconButton-root': { p: { xs: 0.5, sm: 1 } },
        },
      ]}
    >
      {children}
    </Stack>
  );
}
