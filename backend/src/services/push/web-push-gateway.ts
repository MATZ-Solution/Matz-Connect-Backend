import webpush from 'web-push';
import type { PushGateway, PushMessage, PushTarget } from './push-gateway.js';

/** A message that cannot be delivered in an hour is no longer worth showing. */
const DELIVER_WITHIN_SECONDS = 60 * 60;
const SEND_TIMEOUT_MS = 10_000;
const GONE_STATUSES: readonly number[] = [404, 410];

export interface VapidKeys {
  readonly publicKey: string;
  readonly privateKey: string;
  /** A mailto: or https: address the push service can reach the sender at. */
  readonly subject: string;
}

/** Real delivery, signed with the server's own (VAPID) key. */
export class WebPushGateway implements PushGateway {
  readonly publicKey: string;
  private readonly vapid: webpush.VapidKeys & { subject: string };

  constructor(keys: VapidKeys) {
    this.publicKey = keys.publicKey;
    this.vapid = { publicKey: keys.publicKey, privateKey: keys.privateKey, subject: keys.subject };
  }

  async send(target: PushTarget, message: PushMessage): Promise<'sent' | 'gone'> {
    try {
      await webpush.sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        JSON.stringify(message),
        {
          vapidDetails: this.vapid,
          TTL: DELIVER_WITHIN_SECONDS,
          urgency: 'normal',
          timeout: SEND_TIMEOUT_MS,
        },
      );
      return 'sent';
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status !== undefined && GONE_STATUSES.includes(status)) return 'gone';
      throw error;
    }
  }
}
