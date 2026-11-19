export const PRODUCT_NAME = 'MATZ Daily Log';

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
  /** DEC-030: Leave/Off and Bench take the whole working day, so they take no times. */
  workday: { startTime: '09:00', endTime: '17:00' },
  /** D03: saving is allowed above this daily total, with a warning. */
  dailyHoursWarning: 12,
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
