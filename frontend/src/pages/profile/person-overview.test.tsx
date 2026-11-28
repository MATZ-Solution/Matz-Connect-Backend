import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../test/api-stub';
import { ALI, MERN, employeeFixture, profileFixture } from '../../test/fixtures';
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
    expect(screen.getByRole('table', { name: 'Hours per project' })).toHaveTextContent('Website');

    const skills = screen.getByRole('list', { name: 'Skills' });
    expect(within(skills).getByText('Completed 22 Sep 2026 after 5h')).toBeInTheDocument();
    expect(within(skills).getByText('2h so far')).toBeInTheDocument();
    expect(screen.getByText('How these figures are worked out')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Burndown chart' })).toBeNull();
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
    // The burndown chart is the Admin's view only (DEC-041).
    expect(screen.queryByRole('heading', { name: 'Burndown chart' })).toBeNull();
    expect(requests.some((request) => request.path === `/team/members/${ALI.id}/profile`)).toBe(
      true,
    );
  });
});

describe('the burndown chart on an employee’s overview for the Admin (DEC-041)', () => {
  beforeAll(async () => {
    await import('../admin/employees/EmployeeOverviewPage');
  }, 60_000);

  it('shows the month’s target, what is left and the pace, with the figures in a table', async () => {
    stubApi({ role: 'admin', team: null }, (request) => {
      if (request.path === `/employees/${ALI.id}`) {
        return respond(200, { data: employeeFixture });
      }
      if (request.path === `/employees/${ALI.id}/profile`) {
        return respond(200, { data: profileFixture() });
      }
      return undefined;
    });

    renderAppAt(`/admin/employees/${ALI.id}/overview`);

    const heading = await screen.findByRole('heading', { name: 'Burndown chart' });
    const card = heading.closest('section') as HTMLElement;
    // September 2026 has 22 weekdays; one was leave, so 21 days of 8 hours are left to burn.
    expect(card).toHaveTextContent('Target 168h');
    expect(card).toHaveTextContent('160h 30m left');
    expect(card).toHaveTextContent('behind the even pace');
    const table = within(card).getByRole('table', { name: 'Burndown by day' });
    expect(within(table).getByRole('columnheader', { name: 'Left' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Even pace' })).toBeInTheDocument();
  });
});
