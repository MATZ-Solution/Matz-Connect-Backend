import { Schema, model, type Types } from 'mongoose';

const RETAIN_AFTER_EXPIRY_SECONDS = 30 * 24 * 60 * 60;

/** One signed-in device (17.1). The refresh token is stored only as a hash (DR06). */
export interface Session {
  _id: Types.ObjectId;
  employeeId: Types.ObjectId;
  tokenHash: string;
  /** The token this one replaced, kept to recognise a replayed old token (theft detection). */
  previousTokenHash: string | null;
  rotatedAt: Date | null;
  expiresAt: Date;
  revokedAt: Date | null;
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<Session>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    tokenHash: { type: String, required: true },
    previousTokenHash: { type: String, default: null },
    rotatedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    userAgent: { type: String, default: null },
  },
  { timestamps: true, collection: 'sessions' },
);

// Expired sessions are removed automatically some time after they stop working.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: RETAIN_AFTER_EXPIRY_SECONDS });

export const SessionModel = model<Session>('Session', sessionSchema);
