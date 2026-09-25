import { ERROR_CODES, type ErrorCode, type FieldError } from '@matz/shared';

interface AppErrorOptions {
  fieldErrors?: FieldError[] | undefined;
  headers?: Record<string, string> | undefined;
  cause?: unknown;
}

/**
 * An expected failure with a known HTTP status and a message that is safe to show users.
 * Anything else that reaches the error handler is treated as unexpected (ERR12).
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly fieldErrors: FieldError[] | undefined;
  readonly headers: Record<string, string> | undefined;

  constructor(status: number, code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fieldErrors = options.fieldErrors;
    this.headers = options.headers;
  }
}

/** The failures of Section 18, with the wording users see. */
export const Errors = {
  validation: (fieldErrors: FieldError[], message = 'Some fields need attention.') =>
    new AppError(400, ERROR_CODES.VALIDATION_FAILED, message, { fieldErrors }),

  invalidField: (field: string, message: string) => Errors.validation([{ field, message }]),

  invalidCredentials: () =>
    new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Email or password is incorrect.'),

  unauthenticated: () =>
    new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Please sign in to continue.'),

  tokenExpired: () =>
    new AppError(401, ERROR_CODES.TOKEN_EXPIRED, 'Your session needs to be refreshed.'),

  forbidden: () => new AppError(403, ERROR_CODES.FORBIDDEN, "You don't have access to this."),

  notFound: (message = 'This item no longer exists.') =>
    new AppError(404, ERROR_CODES.NOT_FOUND, message),

  conflict: (fieldErrors: FieldError[]) =>
    new AppError(409, ERROR_CODES.CONFLICT, 'This value is already in use.', { fieldErrors }),

  rule: (code: ErrorCode, message: string) => new AppError(422, code, message),

  invalidLink: () =>
    new AppError(
      400,
      ERROR_CODES.INVALID_OR_EXPIRED_LINK,
      'This link is invalid or has expired. Ask for a new one.',
    ),

  tooManyAttempts: (retryAfterSeconds: number) =>
    new AppError(
      429,
      ERROR_CODES.TOO_MANY_ATTEMPTS,
      `Too many attempts. Try again in ${Math.ceil(retryAfterSeconds / 60)} minutes.`,
      { headers: { 'Retry-After': String(retryAfterSeconds) } },
    ),

  rateLimited: (retryAfterSeconds: number) =>
    new AppError(
      429,
      ERROR_CODES.RATE_LIMITED,
      'Too many requests. Please wait a moment and try again.',
      { headers: { 'Retry-After': String(retryAfterSeconds) } },
    ),

  payloadTooLarge: () =>
    new AppError(413, ERROR_CODES.PAYLOAD_TOO_LARGE, 'The request is too large.'),

  internal: (referenceId: string, cause?: unknown) =>
    new AppError(
      500,
      ERROR_CODES.INTERNAL_ERROR,
      `Something went wrong. Reference: ${referenceId}.`,
      { cause },
    ),
};
