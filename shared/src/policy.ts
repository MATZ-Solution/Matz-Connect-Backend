export const PRODUCT_NAME = 'MATZ Connect';

/**
 * DEC-018: each company runs its own installation and names itself with COMPANY_NAME, which
 * production requires. This name is used only where it is not set, in development and tests.
 */
export const DEFAULT_COMPANY_NAME = 'MATZ Solutions';

/**
 * Rules from the SRS that the web app and the API must apply identically.
 * Server-only operational settings (token lifetimes, lockout thresholds, bcrypt cost)
 * live in the API's environment configuration instead.
 */

export const PASSWORD_POLICY = {
  /** D08. */
  minLength: 8,
  /** bcrypt ignores everything after the first 72 bytes, so longer passwords are refused. */
  maxBytes: 72,
} as const;

export const PAGINATION = {
  /** UI07: long tables show 25 rows per page by default. */
  defaultPageSize: 25,
  maxPageSize: 100,
} as const;

export const ENTRY_POLICY = {
  /** D03: saving is allowed above this daily total, with a warning. */
  dailyHoursWarning: 12,
} as const;

/**
 * DEC-083: Leave/Off is taken in whole days, chosen from a list, never as times. A day of leave
 * counts as a working day's hours in the leave figures (it is never worked time, D17).
 */
export const LEAVE_POLICY = {
  maxDays: 30,
  dayHours: 8,
  /** Stored on the entry so it still reads as a normal day; nobody types them. */
  dayStart: '09:00',
  dayEnd: '17:00',
} as const;

export const FIELD_LIMITS = {
  descriptionMaxLength: 500,
  notesMaxLength: 1000,
  nameMaxLength: 100,
  /** RFC 5321 limit for a full email address. */
  emailMaxLength: 254,
  categoryMaxLength: 60,
  searchMaxLength: 100,
} as const;
