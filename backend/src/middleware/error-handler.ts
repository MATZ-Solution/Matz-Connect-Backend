import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';
import type { ProblemDetails } from '@matz/shared';
import type { ErrorRequestHandler, Request } from 'express';
import { ZodError } from 'zod';
import { isDuplicateKeyError } from '../database/errors.js';
import { AppError, Errors } from '../utils/errors.js';
import { toFieldErrors } from './validation.js';

/** Body-parser errors carry a `type` such as "entity.parse.failed". */
function bodyParserErrorType(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('type' in error)) return undefined;
  return typeof error.type === 'string' ? error.type : undefined;
}

function toAppError(error: unknown, referenceId: string): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) return Errors.validation(toFieldErrors(error));
  if (isDuplicateKeyError(error)) return Errors.conflict([]);

  switch (bodyParserErrorType(error)) {
    case 'entity.parse.failed':
      return Errors.validation([], 'The request body is not valid JSON.');
    case 'entity.too.large':
      return Errors.payloadTooLarge();
    default:
      return Errors.internal(referenceId, error);
  }
}

function toProblem(error: AppError, referenceId: string): ProblemDetails {
  return {
    type: `urn:matz-daily-log:problem:${error.code.toLowerCase().replaceAll('_', '-')}`,
    title: STATUS_CODES[error.status] ?? 'Error',
    status: error.status,
    code: error.code,
    detail: error.message,
    ...(error.fieldErrors?.length ? { errors: error.fieldErrors } : {}),
    referenceId,
  };
}

function logFailure(req: Request, original: unknown, error: AppError): void {
  if (error.status >= 500) {
    req.log.error({ err: original }, 'Unexpected error');
  } else if (error.status === 401 || error.status === 403) {
    // NFR07: refused requests are logged as security events.
    req.log.warn({ code: error.code, userId: req.auth?.employeeId }, 'Request refused');
  }
}

/** Turns every failure into one RFC 9457 problem document (CI03) without leaking internals. */
export function createErrorHandler(): ErrorRequestHandler {
  return (error: unknown, req, res, _next) => {
    const referenceId =
      typeof req.id === 'string' || typeof req.id === 'number' ? String(req.id) : randomUUID();
    const appError = toAppError(error, referenceId);
    logFailure(req, error, appError);

    // A streamed download that fails part-way has already sent its headers and some bytes. A
    // second response is impossible, so end the connection: the client sees the download fail.
    if (res.headersSent) {
      res.destroy();
      return;
    }

    res
      .status(appError.status)
      .set(appError.headers ?? {})
      .type('application/problem+json')
      .json(toProblem(appError, referenceId));
  };
}
