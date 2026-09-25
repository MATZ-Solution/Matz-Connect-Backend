import { z } from 'zod';
import { emailSchema, passwordSchema } from './common.js';

/**
 * Sign-in does not apply the new-password rules: a wrong password should get the usual
 * "incorrect" response, not a hint about the password policy.
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(1024),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

/** Used for both invitation and reset links (D06): the token decides which. */
export const setPasswordSchema = z.object({
  token: z.string().min(32, 'This link is not valid').max(256, 'This link is not valid'),
  password: passwordSchema,
});

export type LoginInput = z.input<typeof loginSchema>;
export type LoginData = z.output<typeof loginSchema>;
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type ForgotPasswordData = z.output<typeof forgotPasswordSchema>;
export type SetPasswordInput = z.input<typeof setPasswordSchema>;
export type SetPasswordData = z.output<typeof setPasswordSchema>;
