import { ACCOUNT_LINK_PURPOSES, type AccountLinkPurpose } from '@matz/shared';
import { Schema, model, type Types } from 'mongoose';

const RETAIN_AFTER_EXPIRY_SECONDS = 30 * 24 * 60 * 60;

/** A single-use invitation or password-reset link (D06, 17.1). Only the hash is stored (DR06). */
export interface AccountToken {
  _id: Types.ObjectId;
  employeeId: Types.ObjectId;
  purpose: AccountLinkPurpose;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

const accountTokenSchema = new Schema<AccountToken>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    purpose: { type: String, enum: [...ACCOUNT_LINK_PURPOSES], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'account_tokens' },
);

accountTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: RETAIN_AFTER_EXPIRY_SECONDS });

export const AccountTokenModel = model<AccountToken>('AccountToken', accountTokenSchema);
