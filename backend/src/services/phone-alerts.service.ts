import {
  CURRENT_EMPLOYEE_STATUSES,
  startOfDayInZone,
  todayIn,
  type PushKeyDto,
  type PushSubscriptionInput,
} from '@matz/shared';
import type { Logger } from 'pino';
import { EmployeeModel } from '../models/employee.model.js';
import { LogEntryModel } from '../models/log-entry.model.js';
import { PushSubscriptionModel, type PushSubscription } from '../models/push-subscription.model.js';
import type { AuthContext } from '../utils/auth-context.js';
import type { Clock } from '../utils/clock.js';
import { Errors } from '../utils/errors.js';
import type { PushGateway, PushMessage } from './push/push-gateway.js';

/** A phone is alerted at most this often, however many logs come in. */
const MIN_GAP_MS = 15 * 60_000;
const ALERT_TAG = 'unseen-logs';

/** What the entries service tells once a log is saved. */
export interface EntryAlerts {
  entryLogged(author: AuthContext): Promise<void>;
}

/** Nothing to tell: for a server with no push keys. */
export const noEntryAlerts: EntryAlerts = { entryLogged: () => Promise.resolve() };

/**
 * Alerts on an Admin's phone while the app is closed (DEC-081). Only an Admin can register a
 * phone, and the Admin role is checked again each time a message is sent. The message holds a
 * count and nothing else.
 */
export class PhoneAlertsService implements EntryAlerts {
  constructor(
    private readonly gateway: PushGateway | null,
    private readonly clock: Clock,
    private readonly companyTimezone: string,
    private readonly logger: Logger,
  ) {}

  publicKey(): PushKeyDto {
    if (!this.gateway) throw Errors.notFound('Phone alerts are not set up on this server.');
    return { publicKey: this.gateway.publicKey };
  }

  /** Saves a phone for the caller; the same phone sent again is updated, not duplicated. */
  async register(auth: AuthContext, input: PushSubscriptionInput): Promise<void> {
    if (!this.gateway) throw Errors.notFound('Phone alerts are not set up on this server.');
    // A phone passed to someone else starts afresh, so it never inherits what the last person saw.
    await PushSubscriptionModel.deleteOne({
      endpoint: input.endpoint,
      employeeId: { $ne: auth.employeeId },
    });
    await PushSubscriptionModel.updateOne(
      { endpoint: input.endpoint },
      {
        $set: {
          employeeId: auth.employeeId,
          p256dh: input.keys.p256dh,
          auth: input.keys.auth,
        },
        // Only ever moves forward, so an older tab cannot make the phone forget what it saw.
        ...(input.seenUpTo && { $max: { seenUpTo: new Date(input.seenUpTo) } }),
      },
      { upsert: true },
    );
  }

  /** Whoever holds the address may drop it: it is only known to the phone that owns it. */
  async remove(endpoint: string): Promise<void> {
    await PushSubscriptionModel.deleteOne({ endpoint });
  }

  /** Called after an entry is saved. It never fails the entry: problems go to the log. */
  async entryLogged(author: AuthContext): Promise<void> {
    if (!this.gateway || author.role === 'admin') return;
    try {
      await this.alertAdmins(this.gateway);
    } catch (error) {
      this.logger.error({ err: error }, 'Could not send phone alerts');
    }
  }

  private async alertAdmins(gateway: PushGateway): Promise<void> {
    const phones = await PushSubscriptionModel.find().lean();
    if (phones.length === 0) return;

    const admins = await EmployeeModel.find({
      role: 'admin',
      status: { $in: CURRENT_EMPLOYEE_STATUSES },
    })
      .select('_id')
      .lean();
    const adminIds = new Set(admins.map((admin) => String(admin._id)));
    const now = this.clock.now();
    const startOfToday = startOfDayInZone(todayIn(this.companyTimezone, now), this.companyTimezone);

    for (const phone of phones) {
      if (!adminIds.has(String(phone.employeeId))) continue;
      const since = new Date(Math.max(startOfToday.getTime(), phone.seenUpTo?.getTime() ?? 0));
      const waiting = await LogEntryModel.countDocuments({
        createdAt: { $gt: since },
        employeeId: { $nin: [...adminIds] },
      });
      if (waiting === 0) continue;
      await this.alert(gateway, phone, waiting, now);
    }
  }

  private async alert(
    gateway: PushGateway,
    phone: PushSubscription,
    waiting: number,
    now: Date,
  ): Promise<void> {
    // Taking the slot first, in one step, is what keeps two logs at once from buzzing twice.
    const claimed = await PushSubscriptionModel.updateOne(
      {
        _id: phone._id,
        $or: [
          { lastPushedAt: null },
          { lastPushedAt: { $lte: new Date(now.getTime() - MIN_GAP_MS) } },
        ],
      },
      { $set: { lastPushedAt: now } },
    );
    if (claimed.modifiedCount === 0) return;

    try {
      const outcome = await gateway.send(
        { endpoint: phone.endpoint, p256dh: phone.p256dh, auth: phone.auth },
        messageFor(waiting),
      );
      if (outcome === 'gone') await PushSubscriptionModel.deleteOne({ _id: phone._id });
    } catch (error) {
      // Not delivered, so the next log may try again at once.
      await PushSubscriptionModel.updateOne(
        { _id: phone._id },
        { $set: { lastPushedAt: phone.lastPushedAt } },
      );
      this.logger.warn({ err: error }, 'A phone alert could not be delivered');
    }
  }
}

function messageFor(waiting: number): PushMessage {
  const single = waiting === 1;
  return {
    title: `${waiting} new ${single ? 'log' : 'logs'} to review`,
    body: `You haven't seen ${single ? 'this' : 'these'} yet. Tap to open.`,
    url: '/',
    tag: ALERT_TAG,
  };
}
