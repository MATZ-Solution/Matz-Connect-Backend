/**
 * What the phone's own browser offers for alerts (DEC-081). Alerts are for the Admin inside the
 * installed Android app only, so everything here first checks that it is running there.
 */

export type PhoneAlertState = 'unavailable' | 'off' | 'on' | 'blocked';

/** The installed app on an Android phone: standalone (no address bar), not a tab or a computer. */
export function runsInAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  const installed = window.matchMedia('(display-mode: standalone)').matches;
  return installed && /android/i.test(navigator.userAgent);
}

function canReceivePush(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Whether this phone can take alerts at all, and whether they are on. */
export function phoneAlertsAvailable(): boolean {
  return runsInAndroidApp() && canReceivePush();
}

async function pushManager(): Promise<PushManager> {
  return (await navigator.serviceWorker.ready).pushManager;
}

export async function currentPhoneSubscription(): Promise<PushSubscription | null> {
  if (!phoneAlertsAvailable()) return null;
  return (await pushManager()).getSubscription();
}

export async function readPhoneAlertState(): Promise<PhoneAlertState> {
  if (!phoneAlertsAvailable()) return 'unavailable';
  if (Notification.permission === 'denied') return 'blocked';
  const subscription = await currentPhoneSubscription();
  return subscription && Notification.permission === 'granted' ? 'on' : 'off';
}

/** A push key is sent as base64url text; the browser wants its bytes. */
function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const padded = `${key}${'='.repeat((4 - (key.length % 4)) % 4)}`
    .replaceAll('-', '+')
    .replaceAll('_', '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

/** Asks for permission (this must come from a tap), then subscribes with the server's key. */
export async function subscribeThisPhone(publicKey: string): Promise<PushSubscription | 'blocked'> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'blocked';
  return (await pushManager()).subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyBytes(publicKey),
  });
}

/** Stops this phone receiving messages; returns the address it had, so the server can forget it. */
export async function unsubscribeThisPhone(): Promise<string | null> {
  const subscription = await currentPhoneSubscription();
  if (!subscription) return null;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  return endpoint;
}
