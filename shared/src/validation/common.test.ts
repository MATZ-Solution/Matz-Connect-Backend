import { describe, expect, it } from 'vitest';
import {
  calendarDateSchema,
  createListQuerySchema,
  emailSchema,
  objectIdSchema,
  onlyNameCharacters,
  passwordSchema,
  personNameSchema,
} from './common.js';

describe('passwordSchema', () => {
  it('requires at least 8 characters (D08)', () => {
    expect(passwordSchema.safeParse('short12').success).toBe(false);
    expect(passwordSchema.safeParse('longer12').success).toBe(true);
  });

  it('rejects passwords over 72 bytes, the most bcrypt can use', () => {
    expect(passwordSchema.safeParse('a'.repeat(72)).success).toBe(true);
    // "é" is 2 bytes in UTF-8, so 37 of them is 74 bytes but only 37 characters.
    expect(passwordSchema.safeParse('é'.repeat(37)).success).toBe(false);
  });
});

describe('emailSchema', () => {
  it('trims and lower-cases the address so uniqueness ignores case (D08)', () => {
    expect(emailSchema.parse('  Ayesha.Khan@MATZ.io ')).toBe('ayesha.khan@matz.io');
  });

  it('rejects text that is not an email address', () => {
    expect(emailSchema.safeParse('not-an-email').success).toBe(false);
  });
});

describe('calendarDateSchema', () => {
  it.each(['2026-09-25', '2028-02-29', '2026-12-31'])('accepts %s', (date) => {
    expect(calendarDateSchema.safeParse(date).success).toBe(true);
  });

  it.each(['2026-02-29', '2026-13-01', '2026-04-31', '25/09/2026', '2026-9-5', ''])(
    'rejects %j',
    (date) => {
      expect(calendarDateSchema.safeParse(date).success).toBe(false);
    },
  );
});

describe('objectIdSchema', () => {
  it('accepts a 24-character hexadecimal id', () => {
    expect(objectIdSchema.safeParse('64b7f0c2a1b2c3d4e5f60718').success).toBe(true);
  });

  it.each(['123', '64b7f0c2a1b2c3d4e5f6071z', { $gt: '' }])('rejects %j', (value) => {
    expect(objectIdSchema.safeParse(value).success).toBe(false);
  });
});

describe('createListQuerySchema', () => {
  const schema = createListQuerySchema(['name', 'createdAt']);

  it('defaults to the first page of 25 rows (UI07)', () => {
    expect(schema.parse({})).toEqual({ page: 1, pageSize: 25 });
  });

  it('coerces numbers from query-string text', () => {
    expect(schema.parse({ page: '2', pageSize: '50' })).toMatchObject({ page: 2, pageSize: 50 });
  });

  it('caps the page size at 100', () => {
    expect(schema.safeParse({ pageSize: '500' }).success).toBe(false);
  });

  it('accepts only listed sort fields, ascending or descending', () => {
    expect(schema.parse({ sort: 'name' }).sort).toBe('name');
    expect(schema.parse({ sort: '-createdAt' }).sort).toBe('-createdAt');
    expect(schema.safeParse({ sort: 'passwordHash' }).success).toBe(false);
  });

  it('trims the search text and treats blank text as no search', () => {
    expect(schema.parse({ q: '  ayesha ' }).q).toBe('ayesha');
    expect(schema.parse({ q: '   ' }).q).toBeUndefined();
  });

  it('refuses a search given as an object, blocking operator injection', () => {
    expect(schema.safeParse({ q: { $regex: '.*' } }).success).toBe(false);
  });
});

describe("a person's full name (DEC-071)", () => {
  it.each([
    'Syed Hassan Bukhari',
    "Anne-Marie O'Neil",
    'Sara D’Souza',
    'Dr. S. M. Ali Jr.',
    'José Núñez',
    'Zoë',
    'محمد علی',
    'राहुल शर्मा',
    '李小龙',
  ])('accepts %s', (name) => {
    expect(personNameSchema.safeParse(name).success).toBe(true);
    expect(onlyNameCharacters(name)).toBe(name);
  });

  it.each([
    'Ali2',
    '12345',
    'Ali@Khan',
    'Sara_Malik',
    'Omar (HR)',
    'Zed!',
    'a<script>',
    'Ali \ud83d\ude00',
  ])('refuses %s', (name) => {
    expect(personNameSchema.safeParse(name).success).toBe(false);
  });

  it('refuses punctuation with no letters, and an empty name', () => {
    for (const name of ['-', "' .", '   ']) {
      expect(personNameSchema.safeParse(name).success).toBe(false);
    }
  });

  it('can strip what does not belong, for the box being typed in', () => {
    expect(onlyNameCharacters('Ali2 Khan_#!')).toBe('Ali Khan');
    // A pasted tab or non-breaking space still separates the words.
    expect(onlyNameCharacters('Ali\u00a0Khan\tJr')).toBe('Ali Khan Jr');
  });
});
