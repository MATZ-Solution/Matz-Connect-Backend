import { act, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouteErrorPage } from '../pages/errors/ErrorPages';
import { isScriptLoadError, reloadForNewRelease } from './stale-release';

const KEY = 'matz:reloaded-for-release';

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

/**
 * A page opened before a release asks for scripts that no longer exist, which used to end in
 * "Something went wrong" (DEC-044).
 */
describe('a page left open across a release', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://x/assets/HistoryPage-1.js',
    'error loading dynamically imported module: https://x/assets/HistoryPage-1.js',
    'Importing a module script failed.',
  ])('recognises the browser saying "%s"', (message) => {
    expect(isScriptLoadError(new TypeError(message))).toBe(true);
  });

  it('does not mistake other errors for it', () => {
    expect(isScriptLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isScriptLoadError(null)).toBe(false);
  });

  it('reloads once, not again straight away, and again for a later release', () => {
    const reload = vi.fn();

    expect(reloadForNewRelease({ reload, now: 1_000 })).toBe(true);
    expect(reloadForNewRelease({ reload, now: 5_000 })).toBe(false);
    expect(reloadForNewRelease({ reload, now: 3_600_000 })).toBe(true);

    expect(reload).toHaveBeenCalledTimes(2);
  });

  const showFailingPage = (error: Error) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const router = createMemoryRouter(
      [{ path: '/', lazy: () => Promise.reject(error), errorElement: <RouteErrorPage /> }],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);
  };

  it('reloads from the error screen when the page’s script is gone', async () => {
    showFailingPage(new TypeError('Failed to fetch dynamically imported module: /assets/a.js'));

    await screen.findByRole('heading', { name: 'Something went wrong' });
    // The reload is asked for just after the screen is drawn. Checking at once failed on a busy
    // machine, and the late reload then leaked into the next test.
    await waitFor(() => expect(sessionStorage.getItem(KEY)).not.toBeNull());
  });

  it('does not reload for a real fault in a page', async () => {
    showFailingPage(new Error('boom'));

    await screen.findByRole('heading', { name: 'Something went wrong' });
    // Let anything the screen does after drawing happen before saying nothing did.
    await act(() => Promise.resolve());
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('is answered "not found" by the host for a missing script, never the home page', () => {
    const config = JSON.parse(readFileSync(resolve(__dirname, '../../../vercel.json'), 'utf8')) as {
      rewrites: { source: string; destination: string }[];
    };
    const spa = config.rewrites.find((rewrite) => rewrite.destination === '/index.html');
    const matches = (path: string) => new RegExp(`^${spa?.source}$`).test(path);

    expect(matches('/history')).toBe(true);
    expect(matches('/admin/employees')).toBe(true);
    expect(matches('/assets/HistoryPage-old.js')).toBe(false);
  });
});
