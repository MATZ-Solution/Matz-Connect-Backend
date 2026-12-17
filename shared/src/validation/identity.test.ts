import { describe, expect, it } from 'vitest';
import {
  addressSchema,
  cnicSchema,
  dateOfBirthSchema,
  formatCnicInput,
  formatPhoneInput,
  phoneSchema,
} from './identity.js';

const problem = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe('CNIC number (DEC-082)', () => {
  it.each(['35202-1234567-1', '42101-9876543-2', '61101-0000001-8', '71501-5555555-3'])(
    'takes %s',
    (cnic) => {
      expect(cnicSchema.parse(cnic)).toBe(cnic);
    },
  );

  it('takes the 13 digits without dashes, and stores them with them', () => {
    expect(cnicSchema.parse('3520212345671')).toBe('35202-1234567-1');
    expect(cnicSchema.parse(' 35202 1234567 1 ')).toBe('35202-1234567-1');
  });

  it.each([
    ['too few digits', '35202-123456-1'],
    ['too many digits', '35202-12345678-1'],
    ['letters', '3520A-1234567-1'],
    ['dashes in the wrong place', '352021-234567-1'],
    ['a first digit that is no province (0)', '05202-1234567-1'],
    ['a first digit that is no province (8)', '85202-1234567-1'],
    ['a first digit that is no province (9)', '95202-1234567-1'],
    ['all zeros', '00000-0000000-0'],
    ['symbols', '35202_1234567_1'],
    ['nothing', ''],
  ])('refuses %s', (_name, cnic) => {
    expect(problem(cnicSchema.safeParse(cnic))).toBe(
      'Enter a valid CNIC: 13 digits as 12345-1234567-1',
    );
  });

  it('is shaped as it is typed: digits only, dashes put in, 13 digits at most', () => {
    expect(formatCnicInput('35202')).toBe('35202');
    expect(formatCnicInput('352021')).toBe('35202-1');
    expect(formatCnicInput('352021234567')).toBe('35202-1234567');
    expect(formatCnicInput('3520212345671')).toBe('35202-1234567-1');
    expect(formatCnicInput('35202-1234567-19999')).toBe('35202-1234567-1');
    expect(formatCnicInput('3a5b2c0d2')).toBe('35202');
  });
});

describe('contact number (DEC-082)', () => {
  it.each([
    ['03001234567', '0300-1234567'],
    ['0300-1234567', '0300-1234567'],
    ['0300 1234567', '0300-1234567'],
    ['+92 300 1234567', '0300-1234567'],
    ['+923001234567', '0300-1234567'],
    ['00923001234567', '0300-1234567'],
  ])('takes %s as %s', (typed, stored) => {
    expect(phoneSchema.parse(typed)).toBe(stored);
  });

  it.each([
    ['a landline', '042-35761234'],
    ['too short', '0300-123456'],
    ['too long', '0300-12345678'],
    ['another country', '+44 7700 900123'],
    ['letters', '0300-12a4567'],
    ['nothing', ''],
  ])('refuses %s', (_name, phone) => {
    expect(problem(phoneSchema.safeParse(phone))).toBe(
      'Enter a Pakistani mobile number, such as 0300-1234567',
    );
  });

  it('keeps only what a phone number has, as it is typed', () => {
    expect(formatPhoneInput('0300-12a3 4567')).toBe('0300-123 4567');
    expect(formatPhoneInput('+92 (300) 1234567')).toBe('+92 300 1234567');
  });
});

describe('address (DEC-082)', () => {
  it('takes a real address, tidied', () => {
    expect(addressSchema.parse('  House 12,  Street 4, G-9/2, Islamabad ')).toBe(
      'House 12, Street 4, G-9/2, Islamabad',
    );
  });

  it.each([
    ['nothing', ''],
    ['too short to be an address', 'abc'],
    ['far too long', 'a'.repeat(301)],
  ])('refuses %s', (_name, address) => {
    expect(addressSchema.safeParse(address).success).toBe(false);
  });
});

describe('date of birth (DEC-082)', () => {
  const schema = dateOfBirthSchema(() => '2026-12-16');

  it.each(['1995-04-23', '1926-12-17', '2010-12-16'])('takes %s', (date) => {
    expect(schema.parse(date)).toBe(date);
  });

  it('moves its limits with today, so it still works decades from now (DEC-088)', () => {
    const in2056 = dateOfBirthSchema(() => '2056-06-01');
    expect(in2056.parse('2040-06-01')).toBe('2040-06-01');
    expect(problem(in2056.safeParse('2040-06-02'))).toBe('They must be at least 16 years old');
    expect(problem(in2056.safeParse('1956-06-01'))).toBe(
      'Check the year: that would make them over 100',
    );
  });

  it.each([
    ['not a date', '1995-02-30', 'Enter a valid date'],
    ['written another way', '23/04/1995', 'Enter a valid date'],
    ['someone 100 or older', '1926-12-16', 'Check the year: that would make them over 100'],
    ['someone under 16', '2010-12-17', 'They must be at least 16 years old'],
    ['a date in the future', '2027-01-01', 'They must be at least 16 years old'],
  ])('refuses %s', (_name, date, message) => {
    expect(problem(schema.safeParse(date))).toBe(message);
  });
});
