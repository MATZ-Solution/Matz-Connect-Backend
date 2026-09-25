import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError, errorMessage } from '../../core/api/api-error';

/**
 * Shows the server's field errors next to the matching inputs (UI03). The server's checks are
 * authoritative; the browser only checks for convenience. Returns a message for anything
 * that is not tied to a field on this form, or null.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError) || error.fieldErrors.length === 0) return errorMessage(error);

  const unmatched: string[] = [];
  for (const fieldError of error.fieldErrors) {
    const field = fields.find((candidate) => candidate === fieldError.field);
    if (field)
      setError(field, { type: 'server', message: fieldError.message }, { shouldFocus: true });
    else unmatched.push(fieldError.message);
  }
  return unmatched.length > 0 ? unmatched.join(' ') : null;
}
