import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../test/api-stub';
import { ALI, MERN, profileFixture } from '../../test/fixtures';
import { renderAppAt } from '../../test/render';

// Pages load on demand; loading them once up front keeps compile time out of each test's waits.
beforeAll(async () => {
  await Promise.all([import('./ProfilePage'), import('../team/MemberOverviewPage')]);
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('My profile overview (EMP18)', () => {
  it('shows the figures against the person’s own previous period, where the time went, projects and skills', async () => {
    stubApi({ role: 'employee', name: 'Ali Raza', team: MERN }, (request) =>
      request.path === '/me/profile' ? respond(200, { data: profileFixture() }) : undefined,
    );

    renderAppAt('/profile');

    const tiles = await screen.findByRole('list', { name: 'Summary' });
    const worked = within(tiles).getByText('Worked hours').parentElement;
    expect(worked).toHaveTextContent('96h 30m');
    expect(worked).toHaveTextContent('21% more than the previous period');
    expect(within(tiles).getByText('Days logged').parentElement).toHaveTextContent('17 of 18');
    expect(within(tiles).getByText('Learning').parentElement).toHaveTextContent(
      '12% of worked time',
    );
    expect(within(tiles).getByText('Skills completed').parentElement).toHaveTextContent(
      '5h on average each',
    );

    expect(screen.getByRole('heading', { name: 'Where the time went' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Hours each week' })).toBeInTheDocument();
    // One part at a time (DEC-057).
    expect(screen.queryByRole('list', { name: 'Skills' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Projects' }));
    expect(screen.queryByRole('heading', { name: 'Where the time went' })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Hours by project' })).toHaveTextContent('Website');
    expect(screen.getByRole('table', { name: 'Hours per project' })).toHaveTextContent('Website');

    await userEvent.click(screen.getByRole('tab', { name: 'Days' }));
    expect(screen.getByRole('heading', { name: 'Day by day' })).toBeInTheDocument();
    // Each square carries its day of the month (DEC-078).
    const calendar = screen.getByRole('img', { name: /^Worked hours on each day/ });
    for (const day of ['1', '9', '24']) {
      expect(within(calendar).getByText(day)).toBeInTheDocument();
    }
    expect(within(calendar).queryByText('25')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Skills' }));
    const skills = screen.getByRole('list', { name: 'Skills' });
    expect(within(skills).getByText('Completed 22 Sep 2026 after 5h')).toBeInTheDocument();
    expect(within(skills).getByText('2h so far')).toBeInTheDocument();
    expect(screen.getByText('How these figures are worked out')).toBeInTheDocument();
  });

  it('keeps the account details and password one tab away', async () => {
    stubApi({ role: 'employee', name: 'Ali Raza', team: MERN }, (request) =>
      request.path === '/me/profile' ? respond(200, { data: profileFixture() }) : undefined,
    );

    renderAppAt('/profile');
    await userEvent.click(await screen.findByRole('tab', { name: 'Account and password' }));

    // Longer than the 3 s default: this tab also statically pulls in ChangeEmailDialog (only
    // rendered for an Admin, but still imported here), which needs a moment to compile the
    // first time a test file reaches it.
    expect(
      await screen.findByRole('heading', { name: 'Change password' }, { timeout: 8000 }),
    ).toBeInTheDocument();
  });
});

describe('a member’s overview for their Team Lead (TL06)', () => {
  it('names the team it is limited to and leaves out the email', async () => {
    const requests = stubApi({ role: 'team_lead', team: MERN }, (request) => {
      if (request.path === `/team/members/${ALI.id}/profile`) {
        return respond(200, {
          data: profileFixture({
            teamScope: MERN,
            employee: { ...profileFixture().employee, email: null },
          }),
        });
      }
      if (request.path === '/teams/members') return respond(200, { data: [] });
      return undefined;
    });

    renderAppAt(`/team/members/${ALI.id}/overview`);

    expect(
      await screen.findByText(/You are seeing the work Ali Raza logged in MERN Stack/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ali\.raza@example\.com/)).not.toBeInTheDocument();
    expect(requests.some((request) => request.path === `/team/members/${ALI.id}/profile`)).toBe(
      true,
    );
  });
});
