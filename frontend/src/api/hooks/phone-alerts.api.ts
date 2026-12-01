import type { ItemResponse, PushKeyDto } from '@matz/shared';
import { apiRequest } from '../client';
import { currentPhoneSubscription, phoneAlertsAvailable } from '../../utils/phone-alerts';

export async function fetchPushKey(): Promise<string> {
  return (await apiRequest<ItemResponse<PushKeyDto>>('GET', '/notifications/push/key')).data
    .publicKey;
}

/** Saves this phone for the signed-in Admin; sent again, it updates how far they have seen. */
export function savePhone(subscription: PushSubscription, seenUpTo?: string): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  return apiRequest<void>('PUT', '/notifications/push/subscription', {
    body: { endpoint, keys, ...(seenUpTo && { seenUpTo }) },
  });
}

export function forgetPhone(endpoint: string): Promise<void> {
  return apiRequest<void>('DELETE', '/notifications/push/subscription', { body: { endpoint } });
}

/**
 * Before signing out: this phone stops taking the Admin's alerts, whoever signs in on it next.
 * Best effort, so a failure never keeps anyone from signing out.
 */
export async function dropPhoneAlertsBeforeSignOut(): Promise<void> {
  try {
    if (!phoneAlertsAvailable()) return;
    const subscription = await currentPhoneSubscription();
    if (!subscription) return;
    const { endpoint } = subscription;
    await forgetPhone(endpoint).catch(() => undefined);
    await subscription.unsubscribe();
  } catch {
    // Nothing more to do: the server also stops sending to anyone who is not an Admin.
  }
}
