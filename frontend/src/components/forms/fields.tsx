import ListSubheader from '@mui/material/ListSubheader';
import MenuItem from '@mui/material/MenuItem';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import type { Option } from '@matz/shared';
import { useState } from 'react';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';
import { inputIcon } from './input-icons';

type BaseProps<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
} & Omit<TextFieldProps, 'name' | 'value' | 'onChange' | 'onBlur' | 'select' | 'children'>;

/** What a box does not take: how to remove it, and what to say when something was removed. */
export interface Refusal {
  clean: (text: string) => string;
  message: string;
}

/**
 * Removes what the box does not take, as it is typed or pasted, leaving the cursor where it was.
 * `refused` says whether anything was dropped.
 */
function cleanInPlace(
  input: HTMLInputElement | HTMLTextAreaElement,
  clean: Refusal['clean'],
): { value: string; refused: boolean } {
  const typed = input.value;
  const cleaned = clean(typed);
  if (cleaned !== typed) {
    const caret = Math.max(
      0,
      (input.selectionStart ?? typed.length) - typed.length + cleaned.length,
    );
    input.value = cleaned;
    input.setSelectionRange(caret, caret);
  }
  // A tab or odd space turned into a plain one is not worth a complaint.
  return { value: cleaned, refused: cleaned.length < typed.length };
}

/** A text input bound to a form field; its validation message appears beside it (UI03). */
export function FormTextField<T extends FieldValues>({
  control,
  name,
  helperText,
  refuse,
  ...props
}: BaseProps<T> & { refuse?: Refusal }) {
  const { field, fieldState } = useController({ control, name });
  // Shown in red, like any other error, from a refused keystroke until the next good one.
  const [refused, setRefused] = useState(false);
  const icon = inputIcon(props.type);
  return (
    <TextField
      {...props}
      {...(icon && {
        sx: icon.sx,
        slotProps: {
          ...props.slotProps,
          input: {
            ...(props.slotProps?.input as object | undefined),
            endAdornment: icon.adornment,
          },
        },
      })}
      name={field.name}
      inputRef={field.ref}
      value={field.value ?? ''}
      onChange={
        refuse
          ? (event) => {
              const result = cleanInPlace(event.target, refuse.clean);
              setRefused(result.refused);
              field.onChange(result.value);
            }
          : field.onChange
      }
      onBlur={() => {
        setRefused(false);
        field.onBlur();
      }}
      error={refused || fieldState.invalid}
      helperText={refused ? refuse?.message : (fieldState.error?.message ?? helperText)}
      fullWidth
    />
  );
}

/** A dropdown choice; options that share a `group` are listed under that heading. */
export type SelectOption = Option & { group?: string };

function renderOptions(options: readonly SelectOption[]) {
  return options.flatMap((option, index) => {
    const item = (
      <MenuItem key={option.value} value={option.value}>
        {option.label}
      </MenuItem>
    );
    const startsGroup = option.group && option.group !== options[index - 1]?.group;
    return startsGroup
      ? [<ListSubheader key={`group:${option.group}`}>{option.group}</ListSubheader>, item]
      : [item];
  });
}

/**
 * A dropdown bound to a form field. With `emptyOption`, an empty choice stores null,
 * for optional references such as an Admin's team.
 */
export function FormSelectField<T extends FieldValues>({
  control,
  name,
  options,
  emptyOption,
  helperText,
  ...props
}: BaseProps<T> & { options: readonly SelectOption[]; emptyOption?: string }) {
  const { field, fieldState } = useController({ control, name });
  return (
    <TextField
      {...props}
      select
      name={field.name}
      inputRef={field.ref}
      value={field.value ?? ''}
      onChange={(event) => field.onChange(event.target.value === '' ? null : event.target.value)}
      onBlur={field.onBlur}
      error={fieldState.invalid}
      helperText={fieldState.error?.message ?? helperText}
      fullWidth
    >
      {emptyOption !== undefined && (
        <MenuItem value="">
          <em>{emptyOption}</em>
        </MenuItem>
      )}
      {renderOptions(options)}
    </TextField>
  );
}
