import { ERROR_CODES, type ErrorCode, type FieldError } from '@matz/shared';

/** A failed API call, carrying the server's problem details (CI03). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly fieldErrors: FieldError[] = [],
    readonly referenceId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static offline(): ApiError {
    return new ApiError(
      0,
      ERROR_CODES.NETWORK_ERROR,
      'You appear to be offline. Check your connection and try again.',
    );
  }

  static unexpected(status: number): ApiError {
    return new ApiError(
      status,
      ERROR_CODES.INTERNAL_ERROR,
      'Something went wrong. Please try again.',
    );
  }
}

/** Text to show for any error thrown while calling the API. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    // A validation error about a single field outside a form (for example on a list action).
    if (error.fieldErrors.length === 1 && error.fieldErrors[0]) return error.fieldErrors[0].message;
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}
