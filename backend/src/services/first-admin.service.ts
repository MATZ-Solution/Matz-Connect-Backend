import { emailSchema, personNameSchema, todayIn } from '@matz/shared';
import { z } from 'zod';
import { LOCK_KEYS, lockKey } from '../database/locks.js';
import { withTransaction } from '../database/transaction.js';
import type { Clock } from '../utils/clock.js';
import type { AccountLinkService } from './account-link.service.js';
import { EmployeeModel } from '../models/employee.model.js';

export const firstAdminSettingsSchema = z.object({ name: personNameSchema, email: emailSchema });
export type FirstAdminSettings = z.input<typeof firstAdminSettingsSchema>;

export interface FirstAdminResult {
  outcome: 'created' | 'invitation_resent' | 'already_exists';
  /** Whether the invitation email went out; undefined when none was needed. */
  emailSent?: boolean;
}

/**
 * ADM15, D22: creates the first Admin from deployment settings and emails them an invitation.
 * Running it again never creates a second Admin; it re-sends the invitation only while that
 * first Admin has not yet set a password.
 */
export class FirstAdminService {
  constructor(
    private readonly accountLinks: AccountLinkService,
    private readonly clock: Clock,
    private readonly companyTimezone: string,
  ) {}

  async ensure(settings: FirstAdminSettings): Promise<FirstAdminResult> {
    const { name, email } = firstAdminSettingsSchema.parse(settings);

    const created = await withTransaction(async (session) => {
      await lockKey(LOCK_KEYS.admins, session);
      const admins = await EmployeeModel.find({ role: 'admin' })
        .select('+passwordHash name email')
        .session(session)
        .lean();

      if (admins.length > 0) {
        const [onlyAdmin] = admins;
        const awaitingPassword =
          admins.length === 1 && onlyAdmin?.email === email && !onlyAdmin.passwordHash;
        return awaitingPassword ? { recipient: onlyAdmin, isNew: false } : null;
      }

      const [admin] = await EmployeeModel.create(
        [
          {
            name,
            email,
            role: 'admin',
            teamId: null,
            status: 'active',
            joinedAt: todayIn(this.companyTimezone, this.clock.now()),
            passwordHash: null,
          },
        ],
        { session },
      );
      if (!admin) throw new Error('First Admin was not created');
      return { recipient: admin, isNew: true };
    });

    if (!created) return { outcome: 'already_exists' };

    const token = await this.accountLinks.issue(created.recipient._id, 'invite');
    const emailSent = await this.accountLinks.deliver(created.recipient, 'invite', token);
    return { outcome: created.isNew ? 'created' : 'invitation_resent', emailSent };
  }
}
