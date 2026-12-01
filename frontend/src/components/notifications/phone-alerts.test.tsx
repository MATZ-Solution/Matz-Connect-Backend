import type { Role } from '@matz/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { respond, stubApi, type StubRequest } from '../../test/api-stub';
import { MERN } from '../../test/fixtures';
import { renderAppAt } from '../../test/render';

const ANDROID_APP =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36';
const PUBLIC_KEY =
  'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM';
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/this-phone';
const KEYS = { p256dh: PUBLIC_KEY, auth: 'tBHItJI5svbpez7KI4CCXg' };

interface Phone {
  permission: NotificationPermission;
  subscription: { endpoint: string; toJSON: () => unknown; unsubscribe: ReturnType<typeof vi.fn> };
  subscribed: boolean;
  subscribe: ReturnType<typeof vi.fn>;
  requestPermission: ReturnType<typeof vi.fn>;
}

/** What the Android app's browser offers: installed (standalone), push messages, notifications. */
function setUpPhone(options: { permission?: NotificationPermission; subscribed?: boolean } = {}) {
  const phone: Phone = {
    permission: options.permission ?? 'default',
    subscribed: options.subscribed ?? false,
    subscription: {
      endpoint: ENDPOINT,
      toJSON: () => ({ endpoint: ENDPOINT, keys: KEYS }),
      unsubscribe: vi.fn(() => {
        phone.subscribed = false;
        return Promise.resolve(true);
      }),
    },
    subscribe: vi.fn(() => {
      phone.subscribed = true;
      return Promise.resolve(phone.subscription);
    }),
    requestPermission: vi.fn(() => {
      if (phone.permission === 'default') phone.permission = 'granted';
      return Promise.resolve(phone.permission);
    }),
  };
  const registration = {
    pushManager: {
      getSubscription: vi.fn(() => Promise.resolve(phone.subscribed ? phone.subscription : null)),
      subscribe: phone.subscribe,
    },
  };
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ANDROID_APP);
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('standalone'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  );
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', {
    get permission() {
      return phone.permission;
    },
    requestPermission: phone.requestPermission,
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { ready: Promise.resolve(registration) },
  });
  return phone;
}

const alertRequests = (requests: StubRequest[]) =>
  requests.filter((request) => request.path.startsWith('/notifications/push/'));

function openAs(role: Role, options: { serverHasKey?: boolean } = {}) {
  const requests = stubApi({ role, team: role === 'admin' ? null : MERN }, (request) => {
    if (request.path === '/notifications/today') {
      return respond(200, { data: { entries: [], total: 0 } });
    }
    if (request.path === '/notifications/new-entries') {
      return respond(200, { data: { entries: [], checkedAt: new Date().toISOString() } });
    }
    if (request.path === '/notifications/push/key') {
      return options.serverHasKey === false
        ? respond(404, { status: 404, code: 'NOT_FOUND', detail: 'Phone alerts are not set up.' })
        : respond(200, { data: { publicKey: PUBLIC_KEY } });
    }
    if (request.path === '/notifications/push/subscription')
      return new Response(null, { status: 204 });
    if (request.path === '/auth/logout') return new Response(null, { status: 204 });
    return undefined;
  });
  renderAppAt('/profile');
  return requests;
}

const bell = () => screen.findByRole('button', { name: /^Notifications/ });
const openBell = async () => {
  await userEvent.click(await bell());
  return screen.findByRole('dialog', { name: 'Notifications' });
};
const phoneSwitch = (dialog: HTMLElement) =>
  within(dialog).queryByRole('switch', { name: /Alert me on this phone/ });

// Pages load on demand; loading the one these tests open once keeps compile time out of the waits.
beforeAll(async () => {
  await import('../../pages/profile/ProfilePage');
}, 60_000);

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

describe('turning on alerts for the Admin’s phone (DEC-081)', () => {
  it('offers the switch to the Admin inside the Android app', async () => {
    setUpPhone();
    openAs('admin');

    const dialog = await openBell();

    await waitFor(() => expect(phoneSwitch(dialog)).toBeInTheDocument());
    expect(phoneSwitch(dialog)).not.toBeChecked();
  });

  it.each([
    ['a Team Lead', 'team_lead' as const],
    ['an employee', 'employee' as const],
  ])('does not offer it to %s', async (_who, role) => {
    setUpPhone();
    openAs(role);

    if (role === 'employee') {
      await screen.findByRole('heading', { level: 1 });
      expect(screen.queryByRole('button', { name: /^Notifications/ })).not.toBeInTheDocument();
      return;
    }
    const dialog = await openBell();

    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(phoneSwitch(dialog)).not.toBeInTheDocument();
  });

  it('does not offer it in an ordinary browser tab, or on a computer', async () => {
    setUpPhone();
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    );
    openAs('admin');
    const dialog = await openBell();

    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(phoneSwitch(dialog)).not.toBeInTheDocument();
  });

  it('does not offer it while the server has no push keys, so no switch that cannot work', async () => {
    setUpPhone();
    openAs('admin', { serverHasKey: false });
    const dialog = await openBell();

    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(phoneSwitch(dialog)).not.toBeInTheDocument();
  });

  it('asks the phone for permission, subscribes with the server key and saves the phone', async () => {
    const phone = setUpPhone();
    const requests = openAs('admin');
    const dialog = await openBell();

    await userEvent.click(
      await within(dialog).findByRole('switch', { name: /Alert me on this phone/ }),
    );

    await waitFor(() => expect(phoneSwitch(dialog)).toBeChecked());
    expect(phone.requestPermission).toHaveBeenCalledTimes(1);
    expect(phone.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({ userVisibleOnly: true }),
    );
    const saved = alertRequests(requests).find((request) => request.method === 'PUT');
    expect(saved?.body).toMatchObject({ endpoint: ENDPOINT, keys: KEYS });
  });

  it('turns them off again, forgetting the phone on the server', async () => {
    const phone = setUpPhone({ permission: 'granted', subscribed: true });
    const requests = openAs('admin');
    const dialog = await openBell();
    await waitFor(() => expect(phoneSwitch(dialog)).toBeChecked());

    await userEvent.click(phoneSwitch(dialog)!);

    await waitFor(() => expect(phoneSwitch(dialog)).not.toBeChecked());
    expect(phone.subscription.unsubscribe).toHaveBeenCalled();
    const removed = alertRequests(requests).find((request) => request.method === 'DELETE');
    expect(removed?.body).toEqual({ endpoint: ENDPOINT });
  });

  it('says so when notifications are blocked for the app, and cannot be switched on', async () => {
    setUpPhone({ permission: 'denied' });
    openAs('admin');
    const dialog = await openBell();

    const toggle = await within(dialog).findByRole('switch', { name: /Alert me on this phone/ });

    expect(toggle).toBeDisabled();
    expect(dialog).toHaveTextContent(/blocked/i);
  });
});

describe('keeping alerts with the right person', () => {
  it('tells the server how far the Admin has seen, each time the app opens', async () => {
    setUpPhone({ permission: 'granted', subscribed: true });
    localStorage.setItem('matz.bell-seen.64b7f0c2a1b2c3d4e5f60718', '2026-12-02T08:00:00.000Z');
    const requests = openAs('admin');

    await waitFor(() =>
      expect(
        alertRequests(requests).find((request) => request.method === 'PUT')?.body,
      ).toMatchObject({
        endpoint: ENDPOINT,
        seenUpTo: '2026-12-02T08:00:00.000Z',
      }),
    );
  });

  it('drops a phone left over from an Admin when someone else signs in on it', async () => {
    const phone = setUpPhone({ permission: 'granted', subscribed: true });
    const requests = openAs('employee');

    await waitFor(() =>
      expect(alertRequests(requests).find((request) => request.method === 'DELETE')).toBeDefined(),
    );
    expect(phone.subscription.unsubscribe).toHaveBeenCalled();
    expect(alertRequests(requests).some((request) => request.method === 'PUT')).toBe(false);
  });

  it('forgets the phone when the Admin signs out', async () => {
    const phone = setUpPhone({ permission: 'granted', subscribed: true });
    const requests = openAs('admin');
    await screen.findByRole('heading', { level: 1 });

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    await waitFor(() =>
      expect(alertRequests(requests).find((request) => request.method === 'DELETE')).toBeDefined(),
    );
    expect(phone.subscription.unsubscribe).toHaveBeenCalled();
  });

  it('asks nothing of the server outside the Android app', async () => {
    const requests = stubApi({ role: 'admin', team: null }, (request) => {
      if (request.path === '/notifications/today') {
        return respond(200, { data: { entries: [], total: 0 } });
      }
      if (request.path === '/notifications/new-entries') {
        return respond(200, { data: { entries: [], checkedAt: new Date().toISOString() } });
      }
      return undefined;
    });
    renderAppAt('/profile');
    await screen.findByRole('heading', { level: 1 });
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(alertRequests(requests)).toEqual([]);
  });
});
