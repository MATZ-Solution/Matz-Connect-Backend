export const PRODUCT_NAME = 'MATZ Daily Log';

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

export const FIELD_LIMITS = {
  nameMaxLength: 100,
  /** RFC 5321 limit for a full email address. */
  emailMaxLength: 254,
  categoryMaxLength: 60,
  searchMaxLength: 100,
} as const;
