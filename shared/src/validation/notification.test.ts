import { describe, expect, it } from 'vitest';
import { isKnownPushService, pushRemovalSchema, pushSubscriptionSchema } from './notification.js';

const KEYS = {
  p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
  auth: 'tBHItJI5svbpez7KI4CCXg',
};
const FCM = 'https://fcm.googleapis.com/fcm/send/abc123';

describe('push services we send to (DEC-081)', () => {
  it.each([
    FCM,
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
    'https://web.push.apple.com/abc',
  ])('knows %s', (endpoint) => {
    expect(isKnownPushService(endpoint)).toBe(true);
  });

  it.each([
    'http://fcm.googleapis.com/fcm/send/abc',
    'https://evil.example.com/fcm.googleapis.com',
    'https://fcm.googleapis.com.evil.example/abc',
    'https://169.254.169.254/latest/meta-data',
    'not a url',
  ])('refuses %s, so the server can never be pointed at another address', (endpoint) => {
    expect(isKnownPushService(endpoint)).toBe(false);
  });
});

describe('pushSubscriptionSchema', () => {
  it('takes the subscription a browser gives, and when the phone last saw the logs', () => {
    const parsed = pushSubscriptionSchema.parse({
      endpoint: FCM,
      keys: KEYS,
      seenUpTo: '2026-12-02T08:30:00.000Z',
    });

    expect(parsed.endpoint).toBe(FCM);
    expect(parsed.seenUpTo).toBe('2026-12-02T08:30:00.000Z');
  });

  it('does not need the seen time', () => {
    expect(pushSubscriptionSchema.safeParse({ endpoint: FCM, keys: KEYS }).success).toBe(true);
  });

  it.each([
    ['an address of another service', { endpoint: 'https://example.com/x', keys: KEYS }],
    ['missing keys', { endpoint: FCM }],
    ['a key with characters it cannot have', { endpoint: FCM, keys: { ...KEYS, auth: '$$$' } }],
    ['a seen time that is not a time', { endpoint: FCM, keys: KEYS, seenUpTo: 'yesterday' }],
  ])('refuses %s', (_name, body) => {
    expect(pushSubscriptionSchema.safeParse(body).success).toBe(false);
  });
});

describe('pushRemovalSchema', () => {
  it('needs only the address', () => {
    expect(pushRemovalSchema.safeParse({ endpoint: FCM }).success).toBe(true);
    expect(pushRemovalSchema.safeParse({}).success).toBe(false);
  });
});
