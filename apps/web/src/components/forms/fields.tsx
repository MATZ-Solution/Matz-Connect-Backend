import MenuItem from '@mui/material/MenuItem';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import type { Option } from '@matz/shared';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

type BaseProps<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
} & Omit<TextFieldProps, 'name' | 'value' | 'onChange' | 'onBlur' | 'select' | 'children'>;

/** A text input bound to a form field; its validation message appears beside it (UI03). */
export function FormTextField<T extends FieldValues>({
  control,
  name,
  helperText,
  ...props
}: BaseProps<T>) {
  const { field, fieldState } = useController({ control, name });
  return (
    <TextField
      {...props}
      name={field.name}
      inputRef={field.ref}
      value={field.value ?? ''}
      onChange={field.onChange}
      onBlur={field.onBlur}
      error={fieldState.invalid}
      helperText={fieldState.error?.message ?? helperText}
      fullWidth
    />
  );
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
}: BaseProps<T> & { options: readonly Option[]; emptyOption?: string }) {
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
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
