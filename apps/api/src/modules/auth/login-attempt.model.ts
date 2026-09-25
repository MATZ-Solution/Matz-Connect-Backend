import { Schema, model, type Types } from 'mongoose';

/**
 * Failed sign-in counter per email address (D08). Keyed by the address typed, whether or not an
 * account exists, so lockout behaves identically for unknown emails.
 */
export interface LoginAttempt {
  _id: Types.ObjectId;
  key: string;
  failures: number;
  windowStartedAt: Date;
  lockedUntil: Date | null;
  expiresAt: Date;
}

const loginAttemptSchema = new Schema<LoginAttempt>(
  {
    key: { type: String, required: true, unique: true },
    failures: { type: Number, required: true },
    windowStartedAt: { type: Date, required: true },
    lockedUntil: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'login_attempts', versionKey: false },
);

loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LoginAttemptModel = model<LoginAttempt>('LoginAttempt', loginAttemptSchema);
