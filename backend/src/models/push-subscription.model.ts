import { Schema, model, type Types } from 'mongoose';

/**
 * A phone that takes alerts for an Admin (DEC-081): the address and keys its browser gave when the
 * Admin turned alerts on. Removed when the Admin turns them off or signs out on it, or when the
 * push service says it is gone.
 */
export interface PushSubscription {
  _id: Types.ObjectId;
  employeeId: Types.ObjectId;
  endpoint: string;
  p256dh: string;
  auth: string;
  /** How far this phone has seen the day's logs; alerts count what came after. */
  seenUpTo: Date | null;
  /** When it was last alerted, so a busy day does not buzz it every minute. */
  lastPushedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const pushSubscriptionSchema = new Schema<PushSubscription>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    endpoint: { type: String, required: true, maxlength: 2048 },
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
    seenUpTo: { type: Date, default: null },
    lastPushedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'push_subscriptions' },
);

pushSubscriptionSchema.index({ endpoint: 1 }, { unique: true });
pushSubscriptionSchema.index({ employeeId: 1 });

export const PushSubscriptionModel = model<PushSubscription>(
  'PushSubscription',
  pushSubscriptionSchema,
);
