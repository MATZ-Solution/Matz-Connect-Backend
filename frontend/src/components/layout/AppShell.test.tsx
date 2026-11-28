import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi } from '../../test/api-stub';
import { MERN } from '../../test/fixtures';
import { stubPhone } from '../../test/phone';
import { renderAppAt } from '../../test/render';

beforeAll(async () => {
  await Promise.all([
    import('../../pages/entries/HistoryPage'),
    import('../../pages/profile/ProfilePage'),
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

describe('the phone layout (DEC-047)', () => {
  it("puts a person's own screens in a tab bar, with the rest under More", async () => {
    stubPhone();
    stubEmployee();
    renderAppAt('/');

    const tabs = await screen.findByRole('navigation', { name: 'Tabs' });
    for (const name of ['Today', 'New', 'History', 'Profile']) {
      expect(within(tabs).getByRole('link', { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Open menu' })).not.toBeInTheDocument();

    await userEvent.click(within(tabs).getByRole('button', { name: 'More' }));

    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});
