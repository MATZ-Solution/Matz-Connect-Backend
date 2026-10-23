import { friendlyErrorMap, type FieldError } from '@matz/shared';
import type { Request } from 'express';
import type { ZodError, z } from 'zod';
import { Errors } from '../utils/errors.js';

export interface RequestSchemas {
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
}

export interface ParsedRequest {
  params: unknown;
  query: unknown;
  body: unknown;
}

export function toFieldErrors(error: ZodError): FieldError[] {
  return error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
}

const PARTS = ['params', 'query', 'body'] as const;

/**
 * Validates the request against its route's schemas. Only parsed values reach controllers,
 * so unknown fields are dropped and MongoDB operators such as {"$gt": ""} are refused.
 */
export function parseRequest(req: Request, schemas: RequestSchemas): ParsedRequest {
  const parsed: ParsedRequest = { params: {}, query: {}, body: {} };
  const fieldErrors: FieldError[] = [];

  for (const part of PARTS) {
    const schema = schemas[part];
    if (!schema) continue;
    const result = schema.safeParse((req[part] as unknown) ?? {}, { error: friendlyErrorMap });
    if (result.success) parsed[part] = result.data;
    else fieldErrors.push(...toFieldErrors(result.error));
  }

  if (fieldErrors.length > 0) throw Errors.validation(fieldErrors);
  return parsed;
}
