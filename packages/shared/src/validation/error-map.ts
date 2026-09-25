import type { z } from 'zod';

/**
 * Plain-language messages for the generic validation failures, used by both the API and the
 * web app's forms. Messages written on individual schemas take precedence over these.
 */
export const friendlyErrorMap: z.core.$ZodErrorMap = (issue) => {
  if (issue.code === 'invalid_type' && (issue.input === undefined || issue.input === null)) {
    return 'Required';
  }
  if (issue.code === 'invalid_value') return 'Choose one of the listed options';
  if (issue.code === 'invalid_type') return 'Invalid value';
  return undefined;
};
