import { Errors } from '../../core/errors.js';
import type { Clock } from '../../core/time/clock.js';
import { LoginAttemptModel } from './login-attempt.model.js';

export interface LockoutPolicy {
  maxFailedAttempts: number;
  windowMs: number;
  lockoutMs: number;
}

/**
 * Per-account sign-in lockout (D08): after too many failures within the window, further attempts
 * for that email are refused for the lockout period. Unknown emails are counted the same way.
 */
export class LoginThrottle {
  constructor(
    private readonly policy: LockoutPolicy,
    private readonly clock: Clock,
  ) {}

  async assertNotLocked(email: string): Promise<void> {
    const attempt = await LoginAttemptModel.findOne({ key: email }).lean();
    const now = this.clock.now().getTime();
    const lockedUntil = attempt?.lockedUntil?.getTime();
    if (lockedUntil !== undefined && lockedUntil > now) {
      throw Errors.tooManyAttempts(Math.ceil((lockedUntil - now) / 1000));
    }
  }

  async recordFailure(email: string): Promise<void> {
    const now = this.clock.now();
    const windowStart = new Date(now.getTime() - this.policy.windowMs);
    const lockUntil = new Date(now.getTime() + this.policy.lockoutMs);
    const expiresAt = new Date(
      now.getTime() + Math.max(this.policy.windowMs, this.policy.lockoutMs),
    );

    const isUnset = (field: string) => ({ $in: [{ $type: field }, ['missing', 'null']] });
    // A new window starts on the first failure, when the last window has passed, or after a lockout ends.
    const startsNewWindow = {
      $or: [
        isUnset('$windowStartedAt'),
        { $lte: ['$windowStartedAt', windowStart] },
        { $and: [{ $not: [isUnset('$lockedUntil')] }, { $lte: ['$lockedUntil', now] }] },
      ],
    };

    // One atomic update, so simultaneous failures are all counted.
    await LoginAttemptModel.collection.updateOne(
      { key: email },
      [
        {
          $set: {
            failures: { $cond: [startsNewWindow, 1, { $add: ['$failures', 1] }] },
            windowStartedAt: { $cond: [startsNewWindow, now, '$windowStartedAt'] },
          },
        },
        {
          $set: {
            lockedUntil: {
              $cond: [{ $gte: ['$failures', this.policy.maxFailedAttempts] }, lockUntil, null],
            },
            expiresAt,
          },
        },
      ],
      { upsert: true },
    );
  }

  async reset(email: string): Promise<void> {
    await LoginAttemptModel.deleteOne({ key: email });
  }
}
