import { z } from 'zod';

/** DEC-069: entries logged since a moment. Without one, only the moment of looking comes back. */
export const newEntriesQuerySchema = z.object({
  after: z.iso.datetime({ error: 'Give a date and time' }).optional(),
});

export type NewEntriesQuery = z.output<typeof newEntriesQuerySchema>;

/**
 * The services that deliver a phone's push messages (DEC-081). The server sends to whatever address
 * it is given, so only these are accepted: a made-up address can never make it call somewhere else.
 */
const PUSH_SERVICE_HOSTS: readonly string[] = [
  'fcm.googleapis.com', // Chrome and Android
  'updates.push.services.mozilla.com', // Firefox
  'web.push.apple.com', // Safari
];
const PUSH_SERVICE_DOMAINS: readonly string[] = ['.notify.windows.com', '.push.apple.com'];

export function isKnownPushService(address: string): boolean {
  // Plain https, a bare host name (no sign-in details, no port), then the path.
  const host = /^https:\/\/([a-z0-9.-]+)(?:[/?#]|$)/i.exec(address)?.[1]?.toLowerCase();
  if (!host) return false;
  return (
    PUSH_SERVICE_HOSTS.includes(host) ||
    PUSH_SERVICE_DOMAINS.some((domain) => host.endsWith(domain))
  );
}

const pushAddress = z
  .string()
  .max(2048)
  .refine(isKnownPushService, 'This is not an address a browser push service gives');
const base64Url = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9_-]+={0,2}$/, 'Not a valid key');

/** What a browser's push subscription holds, and how far the phone has seen the day's logs. */
export const pushSubscriptionSchema = z.object({
  endpoint: pushAddress,
  keys: z.object({ p256dh: base64Url, auth: base64Url }),
  seenUpTo: z.iso.datetime({ error: 'Give a date and time' }).optional(),
});

export const pushRemovalSchema = z.object({ endpoint: z.string().max(2048) });

export type PushSubscriptionInput = z.output<typeof pushSubscriptionSchema>;
export type PushRemovalInput = z.output<typeof pushRemovalSchema>;
