import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const SOURCE = readFileSync(`${process.cwd()}/public/sw.js`, 'utf8');

type Listener = (event: Record<string, unknown>) => void;
interface FakeWindow {
  visibilityState: 'visible' | 'hidden';
  focus: ReturnType<typeof vi.fn>;
}

/** Runs the real service worker file against a stand-in for the browser's worker scope. */
function startWorker(windows: FakeWindow[] = []) {
  const listeners = new Map<string, Listener>();
  const scope = {
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: vi.fn(),
    registration: { showNotification: vi.fn(() => Promise.resolve()) },
    clients: {
      claim: vi.fn(),
      matchAll: vi.fn(() => Promise.resolve(windows)),
      openWindow: vi.fn(() => Promise.resolve(null)),
    },
  };
  runInNewContext(SOURCE, { self: scope });

  /** Delivers an event and waits for the work the worker was asked to finish. */
  async function deliver(type: string, event: Record<string, unknown>) {
    const waits: Promise<unknown>[] = [];
    listeners.get(type)?.({ ...event, waitUntil: (work: Promise<unknown>) => waits.push(work) });
    await Promise.all(waits);
  }
  const push = (data: unknown) =>
    deliver('push', {
      data: {
        json: () => {
          if (data instanceof Error) throw data;
          return data;
        },
      },
    });
  return { scope, deliver, push };
}

const message = {
  title: '3 new logs to review',
  body: "You haven't seen these yet. Tap to open.",
  url: '/',
  tag: 'unseen-logs',
};
const win = (visibilityState: 'visible' | 'hidden'): FakeWindow => ({
  visibilityState,
  focus: vi.fn(() => Promise.resolve()),
});

describe('the service worker shows phone alerts (DEC-081)', () => {
  it('shows the alert when the app is not open', async () => {
    const worker = startWorker([]);

    await worker.push(message);

    expect(worker.scope.registration.showNotification).toHaveBeenCalledWith(
      '3 new logs to review',
      expect.objectContaining({
        body: "You haven't seen these yet. Tap to open.",
        tag: 'unseen-logs',
        renotify: true,
        data: { url: '/' },
      }),
    );
  });

  it('shows it when the app is open but out of sight', async () => {
    const worker = startWorker([win('hidden')]);

    await worker.push(message);

    expect(worker.scope.registration.showNotification).toHaveBeenCalledTimes(1);
  });

  it('keeps quiet while the app is on screen, where the bell and pop-ups already tell', async () => {
    const worker = startWorker([win('visible')]);

    await worker.push(message);

    expect(worker.scope.registration.showNotification).not.toHaveBeenCalled();
  });

  it('still shows something plain when the message cannot be read', async () => {
    const worker = startWorker([]);

    await worker.push(new Error('not json'));

    expect(worker.scope.registration.showNotification).toHaveBeenCalledWith(
      'MATZ Daily Log',
      expect.objectContaining({ body: 'You have new logs to review.' }),
    );
  });
});

describe('tapping an alert', () => {
  const tap = (worker: ReturnType<typeof startWorker>, url: unknown) => {
    const close = vi.fn();
    return worker
      .deliver('notificationclick', { notification: { close, data: { url } } })
      .then(() => close);
  };

  it('opens the app when it is closed', async () => {
    const worker = startWorker([]);

    const close = await tap(worker, '/');

    expect(close).toHaveBeenCalled();
    expect(worker.scope.clients.openWindow).toHaveBeenCalledWith('/');
  });

  it('brings the app forward when it is already open, instead of opening a second one', async () => {
    const open = win('hidden');
    const worker = startWorker([open]);

    await tap(worker, '/');

    expect(open.focus).toHaveBeenCalled();
    expect(worker.scope.clients.openWindow).not.toHaveBeenCalled();
  });

  it.each(['https://evil.example.com/', '//evil.example.com', 'javascript:alert(1)', undefined])(
    'only ever opens a page of the app, never %s',
    async (url) => {
      const worker = startWorker([]);

      await tap(worker, url);

      expect(worker.scope.clients.openWindow).toHaveBeenCalledWith('/');
    },
  );
});

describe('the service worker still stores nothing', () => {
  it('has no cache of pages or replies', () => {
    expect(SOURCE).not.toMatch(/caches\./);
  });
});
