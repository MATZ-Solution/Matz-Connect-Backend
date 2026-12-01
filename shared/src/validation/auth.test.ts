import { describe, expect, it } from 'vitest';
import { forgotPasswordSchema, loginSchema, setPasswordSchema } from './auth.js';

describe('loginSchema (EMP01)', () => {
  it('normalises the email and keeps the password exactly as typed', () => {
    expect(loginSchema.parse({ email: ' Ali@MATZ.io', password: ' secret ' })).toEqual({
      email: 'ali@matz.io',
      password: ' secret ',
    });
  });

  it('does not apply the new-password length rule when signing in', () => {
    expect(loginSchema.safeParse({ email: 'ali@matz.io', password: 'x' }).success).toBe(true);
  });

  it('refuses an operator object in place of the email', () => {
    expect(loginSchema.safeParse({ email: { $ne: null }, password: 'x' }).success).toBe(false);
  });
});

describe('forgotPasswordSchema (EMP02)', () => {
  it('requires a valid email', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'nope' }).success).toBe(false);
  });
});

describe('setPasswordSchema (D06)', () => {
  const token = 'A'.repeat(43);

  it('applies the password policy (D08)', () => {
    expect(setPasswordSchema.safeParse({ token, password: 'short' }).success).toBe(false);
    expect(setPasswordSchema.safeParse({ token, password: 'long-enough-1' }).success).toBe(true);
  });

  it('refuses a token that is too short to be one we issued', () => {
    expect(setPasswordSchema.safeParse({ token: 'abc', password: 'long-enough-1' }).success).toBe(
      false,
    );
  });
});
