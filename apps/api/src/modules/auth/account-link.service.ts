import { ACCOUNT_LINK_PATHS, type AccountLinkPurpose } from '@matz/shared';
import type { ClientSession, Types } from 'mongoose';
import type { Logger } from 'pino';
import { Errors } from '../../core/errors.js';
import { generateOpaqueToken, hashOpaqueToken } from '../../core/security/opaque-token.js';
import type { Clock } from '../../core/time/clock.js';
import type { Mailer } from '../mail/mailer.js';
import { accountLinkEmail } from '../mail/templates.js';
import { AccountTokenModel } from './account-token.model.js';

export interface LinkRecipient {
  _id: Types.ObjectId;
  name: string;
  email: string;
}

export interface AccountLinkOptions {
  appOrigin: string;
  companyName: string;
  inviteLinkTtlMs: number;
  resetLinkTtlMs: number;
}

/**
 * The one emailed-link process for invitations, "Forgot password" and Admin resets (D06).
 * Links are single-use, expire, and are stored only as hashes; issuing a new link cancels
 * any earlier unused one.
 */
export class AccountLinkService {
  constructor(
    private readonly options: AccountLinkOptions,
    private readonly clock: Clock,
    private readonly mailer: Mailer,
    private readonly logger: Logger,
  ) {}

  async issue(
    employeeId: Types.ObjectId,
    purpose: AccountLinkPurpose,
    session?: ClientSession,
  ): Promise<string> {
    await AccountTokenModel.deleteMany({ employeeId, usedAt: null }, { session });
    const token = generateOpaqueToken();
    await AccountTokenModel.create(
      [
        {
          employeeId,
          purpose,
          tokenHash: hashOpaqueToken(token),
          expiresAt: new Date(this.clock.now().getTime() + this.ttlFor(purpose)),
        },
      ],
      { session },
    );
    return token;
  }

  /** Marks the link as used and returns whose it is; refuses used, expired or unknown links. */
  async consume(token: string, session: ClientSession): Promise<{ employeeId: Types.ObjectId }> {
    const now = this.clock.now();
    const record = await AccountTokenModel.findOneAndUpdate(
      { tokenHash: hashOpaqueToken(token), usedAt: null, expiresAt: { $gt: now } },
      { usedAt: now },
      { session },
    ).lean();
    if (!record) throw Errors.invalidLink();
    return { employeeId: record.employeeId };
  }

  /**
   * Emails the link. A failure is logged and reported as false rather than thrown, because the
   * account change that triggered it is already saved (ERR11).
   */
  async deliver(
    recipient: LinkRecipient,
    purpose: AccountLinkPurpose,
    token: string,
  ): Promise<boolean> {
    const message = accountLinkEmail({
      purpose,
      companyName: this.options.companyName,
      recipientName: recipient.name,
      url: `${this.options.appOrigin}${ACCOUNT_LINK_PATHS[purpose]}#token=${token}`,
      validForMs: this.ttlFor(purpose),
    });
    try {
      await this.mailer.send({ to: recipient.email, ...message });
      return true;
    } catch (error) {
      this.logger.error(
        { err: error, userId: recipient._id.toString(), purpose },
        'Account email could not be sent',
      );
      return false;
    }
  }

  private ttlFor(purpose: AccountLinkPurpose): number {
    return purpose === 'invite' ? this.options.inviteLinkTtlMs : this.options.resetLinkTtlMs;
  }
}
