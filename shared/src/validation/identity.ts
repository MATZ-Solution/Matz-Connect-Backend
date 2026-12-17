import { z } from 'zod';
import { isValidCalendarDate } from '../lib/calendar-date.js';

/**
 * An employee's identity and contact details (DEC-082): their CNIC, mobile number and addresses.
 * The same rules run in the browser, as the boxes are typed in, and on the server.
 */

export const CNIC_MESSAGE = 'Enter a valid CNIC: 13 digits as 12345-1234567-1';
export const PHONE_MESSAGE = 'Enter a Pakistani mobile number, such as 0300-1234567';

/**
 * A Pakistani CNIC: five digits for the area, seven for the person, one check digit, written
 * 12345-1234567-1. The first digit names the province or territory (1 to 7), so 0, 8 and 9 are
 * never a real CNIC.
 */
export const CNIC_PATTERN = /^[1-7]\d{4}-\d{7}-\d$/;
const CNIC_DIGITS = 13;

/** What a CNIC box holds as it is typed: digits only, at most 13, with the dashes put in. */
export function formatCnicInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, CNIC_DIGITS);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

/** The 13 digits, split only where a CNIC is split, by a dash, a space or nothing. */
const CNIC_AS_TYPED = /^(\d{5})[\s-]?(\d{7})[\s-]?(\d)$/;

/** Written the one standard way, then checked; separators anywhere else are refused. */
export const cnicSchema = z
  .string()
  .trim()
  .transform((text) => text.replace(CNIC_AS_TYPED, '$1-$2-$3'))
  .pipe(z.string().regex(CNIC_PATTERN, CNIC_MESSAGE));

/** What a phone box keeps as it is typed: digits, one leading +, spaces and dashes. */
export function formatPhoneInput(text: string): string {
  const kept = text.replace(/[^\d+\s-]/g, '');
  const plus = kept.trimStart().startsWith('+') ? '+' : '';
  return plus + kept.replace(/\+/g, '').replace(/\s+/g, ' ').replace(/^\s/, '');
}

/**
 * A Pakistani mobile number, given as 03XX-XXXXXXX or with the country code (+92 or 0092),
 * stored the one local way: 0300-1234567. Landlines and other countries are refused.
 */
export const phoneSchema = z
  .string()
  .trim()
  .transform((text) => {
    if (!/^\+?[\d\s-]+$/.test(text)) return text;
    const digits = text.replace(/\D/g, '');
    const national = digits.startsWith('0092')
      ? `0${digits.slice(4)}`
      : digits.startsWith('92') && text.startsWith('+')
        ? `0${digits.slice(2)}`
        : digits;
    return /^03\d{9}$/.test(national) ? `${national.slice(0, 4)}-${national.slice(4)}` : text;
  })
  .pipe(z.string().regex(/^03\d{2}-\d{7}$/, PHONE_MESSAGE));

const ADDRESS_MIN = 10;
const ADDRESS_MAX = 300;

/** A postal address, with spaces tidied. Long enough to be one, short enough for a form. */
export const addressSchema = z
  .string()
  .transform((text) => text.replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(ADDRESS_MIN, 'Enter the full address: house, street, area and city')
      .max(ADDRESS_MAX, `Use at most ${ADDRESS_MAX} characters`),
  );

/** DEC-088: both limits move with today's date, so the rule never needs a new year typed in. */
export const MIN_AGE_YEARS = 16;
export const MAX_AGE_YEARS = 100;

/** The date `years` before `today` (both YYYY-MM-DD), for an age check without time zones. */
export function yearsBefore(today: string, years: number): string {
  return `${String(Number(today.slice(0, 4)) - years).padStart(4, '0')}${today.slice(4)}`;
}

/**
 * DEC-082, DEC-088: a date of birth. A real calendar date, at least 16 and under 100 years ago,
 * counted from today, so a mistyped year (2025 or 1895 for 1995) is caught in any year.
 */
export function dateOfBirthSchema(
  today: () => string = () => new Date().toISOString().slice(0, 10),
) {
  return z
    .string()
    .refine(isValidCalendarDate, 'Enter a valid date')
    .refine(
      (date) => date > yearsBefore(today(), MAX_AGE_YEARS),
      `Check the year: that would make them over ${MAX_AGE_YEARS}`,
    )
    .refine(
      (date) => date <= yearsBefore(today(), MIN_AGE_YEARS),
      `They must be at least ${MIN_AGE_YEARS} years old`,
    );
}
