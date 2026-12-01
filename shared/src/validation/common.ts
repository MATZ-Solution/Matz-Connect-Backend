import { z } from 'zod';
import { isValidCalendarDate } from '../lib/calendar-date.js';
import { utf8ByteLength } from '../lib/utf8.js';
import { FIELD_LIMITS, PAGINATION, PASSWORD_POLICY } from '../policy.js';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

export const idParamsSchema = z.object({ id: objectIdSchema });

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(FIELD_LIMITS.nameMaxLength, `Use at most ${FIELD_LIMITS.nameMaxLength} characters`);

/**
 * What does not belong in a person's name. Names keep letters of any alphabet (with their accents
 * and joiners), spaces, apostrophes, hyphens and full stops (DEC-071).
 */
const NOT_IN_A_NAME = /[^\p{L}\p{M}\p{Join_Control} .'\u2019-]/gu;
export const PERSON_NAME_MESSAGE = 'Numbers and symbols are not allowed';

/** The text without anything a name does not take: what a name box accepts as it is typed. */
export function onlyNameCharacters(text: string): string {
  return text.replace(/\s/g, ' ').replace(NOT_IN_A_NAME, '');
}

/** A person's full name. Projects, teams and skills use `nameSchema`, as they may hold numbers. */
export const personNameSchema = nameSchema
  .refine((name) => onlyNameCharacters(name) === name, PERSON_NAME_MESSAGE)
  .refine((name) => /\p{L}/u.test(name), PERSON_NAME_MESSAGE);

/** Trimmed and lower-cased so that uniqueness and sign-in ignore letter case (D08). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .email('Enter a valid email address')
      .max(FIELD_LIMITS.emailMaxLength, 'Email address is too long'),
  );

/** What a new password needs, in the order a person is told about it (DEC-076). */
const PASSWORD_PARTS: readonly { needs: string; has: (password: string) => boolean }[] = [
  {
    needs: `${PASSWORD_POLICY.minLength} or more characters`,
    has: (password) => password.length >= PASSWORD_POLICY.minLength,
  },
  { needs: 'a letter', has: (password) => /\p{L}/u.test(password) },
  { needs: 'a number', has: (password) => /\d/.test(password) },
  { needs: 'a symbol', has: (password) => /[^\p{L}\p{M}\p{N}\s]/u.test(password) },
];

/** Names what is missing from a new password, all at once, or null when it has everything. */
export function missingFromPassword(password: string): string | null {
  const missing = PASSWORD_PARTS.filter((part) => !part.has(password)).map((part) => part.needs);
  if (missing.length === 0) return null;
  const last = missing.pop();
  return `Needs ${missing.length > 0 ? `${missing.join(', ')} and ` : ''}${last}`;
}

/** For a new password only: signing in with an older one is not affected. */
export const passwordSchema = z.string().superRefine((password, context) => {
  const message =
    missingFromPassword(password) ??
    (utf8ByteLength(password) > PASSWORD_POLICY.maxBytes ? 'Password is too long' : null);
  if (message) context.addIssue({ code: 'custom', message });
});

export const calendarDateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Enter a valid date (YYYY-MM-DD)');

/** Validation for PATCH bodies: at least one field must be present. */
export function hasAnyField(value: Record<string, unknown>): boolean {
  return Object.values(value).some((field) => field !== undefined);
}

export const NO_CHANGES_MESSAGE = 'Change at least one field';

const searchTextSchema = z
  .string()
  .trim()
  .max(FIELD_LIMITS.searchMaxLength)
  .transform((text) => text || undefined)
  .optional();

export type SortParam<TField extends string> = TField | `-${TField}`;

/**
 * Query-string schema shared by every paginated list endpoint (UI07).
 * `sort` accepts only the listed fields; a leading "-" sorts in descending order.
 */
export function createListQuerySchema<const TField extends string>(
  sortFields: readonly [TField, ...TField[]],
) {
  const sortValues = sortFields.flatMap((field) => [field, `-${field}`]) as [
    SortParam<TField>,
    ...SortParam<TField>[],
  ];
  return z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .max(PAGINATION.maxPageSize)
      .default(PAGINATION.defaultPageSize),
    sort: z.enum(sortValues).optional(),
    q: searchTextSchema,
  });
}
