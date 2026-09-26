import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi } from '../../test/api-stub';
import { MERN } from '../../test/fixtures';
import { renderAppAt } from '../../test/render';

beforeAll(async () => {
  await Promise.all([
    import('../../features/entries/HistoryPage'),
    import('../../features/profile/ProfilePage'),
  ]);
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

const stubEmployee = () =>
  stubApi({ role: 'employee', team: MERN }, (request) => {
    if (request.path === '/me/entries') return respond(200, page([]));
    if (request.path === '/me/entries/filters') {
      return respond(200, { data: { projects: [], skills: [] } });
    }
    if (request.path === '/me/entry-options') {
      return respond(200, { data: { projects: [], skills: [] } });
    }
    if (request.path === '/auth/logout') return new Response(null, { status: 204 });
    return undefined;
  });

describe('signing out (EMP16)', () => {
  it.each([
    ['/', 'Today'],
    ['/entries/new', 'New log entry'],
    ['/history', 'My history'],
    ['/profile', 'My profile'],
  ])('offers Sign out on %s', async (path, heading) => {
    stubEmployee();

    renderAppAt(path);

    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('ends the session and returns to the sign-in screen', async () => {
    const requests = stubEmployee();
    renderAppAt('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(requests.some((request) => request.path === '/auth/logout')).toBe(true);
  });
});
