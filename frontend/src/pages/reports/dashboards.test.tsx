import type { DashboardDto, EntityRef } from '@matz/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { respond, stubApi, type StubRequest } from '../../test/api-stub';
import { MERN, dashboardFixture } from '../../test/fixtures';
import { renderAppAt } from '../../test/render';

const dashboard = (team: EntityRef | null): { data: DashboardDto } => ({
  data: dashboardFixture(team),
});

const dashboardRequests = (requests: StubRequest[], path: string) =>
  requests.filter((request) => request.path === path);

/** MUI names a dropdown by its label followed by its current value. */
const dropdown = (label: string) => ({ name: new RegExp(`^${label}`) });

// Pages load on demand; loading them once up front keeps compile time out of each test's waits.
beforeAll(async () => {
  await Promise.all([
    import('./TeamDashboardPage'),
    import('./CompanyDashboardPage'),
    import('./ReportsPage'),
  ]);
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Team Dashboard (TL01, TL02, D20)', () => {
  it("leads a Team Lead's own team dashboard with stat tiles, and shows every chart's figures in a table (UI08)", async () => {
    const requests = stubApi({ role: 'team_lead', team: MERN }, (request) =>
      request.path === '/reports/team-dashboard' ? respond(200, dashboard(MERN)) : undefined,
    );

    renderAppAt('/team/dashboard');

    const tiles = await screen.findByRole('list', { name: 'Summary' });
    // The tile is named after the period, which depends on the date the test runs on.
    expect(within(tiles).getByText(/^Hours /).parentElement).toHaveTextContent('6h');
    expect(within(tiles).getByText('Active projects').parentElement).toHaveTextContent('3');

    const hours = screen.getByRole('table', { name: 'Hours per member' });
    const row = within(hours).getByRole('row', { name: /Ali Raza/ });
    expect(row).toHaveTextContent('8h');
    expect(row).toHaveTextContent('25.0%');
    expect(
      within(hours).getByRole('columnheader', { name: 'Leave/Off (not worked)' }),
    ).toBeInTheDocument();
    // One report at a time (DEC-058).
    expect(screen.queryByRole('table', { name: 'Hours per project' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Projects' }));
    expect(screen.getByRole('table', { name: 'Hours per project' })).toHaveTextContent('Website');
    await userEvent.click(screen.getByRole('tab', { name: 'Learning' }));
    expect(screen.getByRole('table', { name: 'Learning per member' })).toHaveTextContent('2h');
    // The Skill Summary is company-wide (Section 7), so a team's dashboard leaves it out.
    expect(screen.queryByRole('tab', { name: 'Skills' })).not.toBeInTheDocument();

    // A Team Lead never names a team: the server uses their own (TL01).
    expect(
      dashboardRequests(requests, '/reports/team-dashboard')[0]?.query.get('teamId'),
    ).toBeNull();
  });

  it('asks an Admin which team to show before loading anything (D20)', async () => {
    const requests = stubApi({ role: 'admin' }, (request) => {
      if (request.path === '/teams/options') return respond(200, { data: [MERN] });
      if (request.path === '/reports/team-dashboard') return respond(200, dashboard(MERN));
      return undefined;
    });

    renderAppAt('/team/dashboard');

    expect(await screen.findByText('Choose a team to see its dashboard.')).toBeInTheDocument();
    expect(dashboardRequests(requests, '/reports/team-dashboard')).toHaveLength(0);

    await userEvent.click(await screen.findByRole('combobox', dropdown('Team')));
    await userEvent.click(await screen.findByRole('option', { name: 'MERN Stack' }));

    expect(await screen.findByText('How MERN Stack spends its time.')).toBeInTheDocument();
    expect(dashboardRequests(requests, '/reports/team-dashboard')[0]?.query.get('teamId')).toBe(
      MERN.id,
    );
  });
});

describe('export (TL05, ADM03, D19)', () => {
  it('downloads the view on screen, with the same filters, under the file name the server gives', async () => {
    const requests = stubApi({ role: 'team_lead', team: MERN }, (request) => {
      if (request.path === '/reports/team-dashboard') return respond(200, dashboard(MERN));
      if (request.path === '/reports/employee-hours/export') {
        return new Response('Employee\r\n', {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition':
              'attachment; filename="matz-employee-hours-2026-08-01-to-2026-08-31.csv"',
          },
        });
      }
      return undefined;
    });
    URL.createObjectURL = vi.fn(() => 'blob:export');
    URL.revokeObjectURL = vi.fn();
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });

    renderAppAt('/team/dashboard?from=2026-08-01&to=2026-08-31');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Export employee hours summary' }),
    );
    await userEvent.click(await screen.findByRole('menuitem', { name: 'CSV (.csv)' }));

    await waitFor(() =>
      expect(saved).toEqual(['matz-employee-hours-2026-08-01-to-2026-08-31.csv']),
    );
    const exportRequest = dashboardRequests(requests, '/reports/employee-hours/export')[0];
    expect(Object.fromEntries(exportRequest?.query ?? [])).toEqual({
      from: '2026-08-01',
      to: '2026-08-31',
      format: 'csv',
    });
  });

  it('offers an Admin the raw entries and all four reports on Reports & Export', async () => {
    const requests = stubApi({ role: 'admin' }, (request) => {
      if (request.path === '/reports/company-dashboard') return respond(200, dashboard(null));
      if (request.path === '/reports/entries/export') {
        return new Response('x', {
          headers: { 'Content-Disposition': 'attachment; filename="matz-entries.xlsx"' },
        });
      }
      return undefined;
    });
    URL.createObjectURL = vi.fn(() => 'blob:export');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    renderAppAt('/admin/reports');

    for (const [tab, table] of [
      ['People', 'Hours per member'],
      ['Projects', 'Hours per project'],
      ['Learning', 'Learning per member'],
      ['Skills', 'Skills'],
    ] as const) {
      await userEvent.click(await screen.findByRole('tab', { name: tab }));
      expect(screen.getByRole('table', { name: table })).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole('button', { name: 'Export raw log entries' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Excel (.xlsx)' }));

    await waitFor(() =>
      expect(dashboardRequests(requests, '/reports/entries/export')[0]?.query.get('format')).toBe(
        'xlsx',
      ),
    );
  });
});

describe('Company Dashboard (ADM01)', () => {
  it('covers every team by default and can be narrowed to one', async () => {
    const requests = stubApi({ role: 'admin' }, (request) => {
      if (request.path === '/teams/options') return respond(200, { data: [MERN] });
      if (request.path === '/reports/company-dashboard') {
        return respond(200, dashboard(request.query.get('teamId') ? MERN : null));
      }
      return undefined;
    });

    renderAppAt('/admin/dashboard');

    expect(await screen.findByText(/Figures for every team, 1–30 Sep 2026/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Skills' }));
    expect(screen.getByRole('table', { name: 'Skills' })).toHaveTextContent('React');

    await userEvent.click(await screen.findByRole('combobox', dropdown('Team')));
    await userEvent.click(await screen.findByRole('option', { name: 'MERN Stack' }));

    expect(await screen.findByText(/Figures for MERN Stack, 1–30 Sep 2026/)).toBeInTheDocument();
    expect(
      dashboardRequests(requests, '/reports/company-dashboard').at(-1)?.query.get('teamId'),
    ).toBe(MERN.id);
  });

  it('is refused to a Team Lead, who has no Admin area (ADM01)', async () => {
    stubApi({ role: 'team_lead', team: MERN });

    renderAppAt('/admin/dashboard');

    expect(await screen.findByRole('heading', { name: /access/i })).toBeInTheDocument();
  });
});

describe('date range of a report (Section 7)', () => {
  // "Today" is Saturday 26 Sep 2026 in the company timezone. Only Date is faked, so waits still run.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-09-26T07:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const stubCompanyDashboard = () =>
    stubApi({ role: 'admin' }, (request) => {
      if (request.path === '/teams/options') return respond(200, { data: [MERN] });
      if (request.path === '/reports/company-dashboard') return respond(200, dashboard(null));
      return undefined;
    });
  const periodChoice = async (name: string) => {
    const group = await screen.findByRole('radiogroup', { name: 'Period' });
    return within(group).getByRole('radio', { name });
  };
  const lastRange = (requests: StubRequest[]) => {
    const query = dashboardRequests(requests, '/reports/company-dashboard').at(-1)?.query;
    return { from: query?.get('from'), to: query?.get('to') };
  };

  it('shows the periods as choices, this month first chosen, without the date fields', async () => {
    stubCompanyDashboard();

    renderAppAt('/admin/dashboard');

    expect(await periodChoice('This month')).toBeChecked();
    for (const name of [
      'Today',
      'This week',
      'Last week',
      'Last month',
      'This year',
      'Pick a date',
      'Custom range',
    ]) {
      expect(await periodChoice(name)).not.toBeChecked();
    }
    expect(screen.queryByLabelText('From')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('To')).not.toBeInTheDocument();
  });

  it('narrows the figures to the period chosen', async () => {
    const requests = stubCompanyDashboard();

    renderAppAt('/admin/dashboard');
    // The choices stay disabled until the company timezone is known.
    await waitFor(async () => expect(await periodChoice('Last month')).toBeEnabled());
    await userEvent.click(await periodChoice('Last month'));

    await waitFor(() =>
      expect(lastRange(requests)).toEqual({ from: '2026-08-01', to: '2026-08-31' }),
    );
    expect(await periodChoice('Last month')).toBeChecked();
    expect(screen.queryByLabelText('From')).not.toBeInTheDocument();
  });

  /** Answers like the server: the range asked for, one day's figures. */
  const stubDays = () =>
    stubApi({ role: 'admin' }, (request) => {
      if (request.path === '/teams/options') return respond(200, { data: [MERN] });
      if (request.path !== '/reports/company-dashboard') return undefined;
      const data = dashboardFixture(null);
      const from = request.query.get('from');
      const to = request.query.get('to');
      if (from && to) data.range = { from, to };
      return respond(200, { data });
    });

  it('shows Today: every figure is for today only (DEC-045)', async () => {
    const requests = stubDays();

    renderAppAt('/admin/dashboard');
    await waitFor(async () => expect(await periodChoice('Today')).toBeEnabled());
    await userEvent.click(await periodChoice('Today'));

    await waitFor(() =>
      expect(lastRange(requests)).toEqual({ from: '2026-09-26', to: '2026-09-26' }),
    );
    const tiles = await screen.findByRole('list', { name: 'Summary' });
    await waitFor(() => expect(within(tiles).getByText('Hours today')).toBeInTheDocument());
    expect(within(tiles).getByText('Hours today').parentElement).toHaveTextContent('6h');
    expect(within(tiles).getByText('Entries today').parentElement).toHaveTextContent('4');
    expect(within(tiles).getByText('People who logged today').parentElement).toHaveTextContent('2');
    expect(screen.queryByText(/this week|this month/, { selector: 'li *' })).toBeNull();
    expect(await periodChoice('Today')).toBeChecked();
  });

  it('names the tiles after the period chosen, this month first', async () => {
    stubDays();

    renderAppAt('/admin/dashboard');

    const tiles = await screen.findByRole('list', { name: 'Summary' });
    expect(await within(tiles).findByText('Hours this month')).toBeInTheDocument();
    expect(within(tiles).queryByText('Hours today')).not.toBeInTheDocument();
  });

  it('shows the figures of one picked date, starting on today and not beyond it', async () => {
    const requests = stubDays();

    renderAppAt('/admin/dashboard');
    await waitFor(async () => expect(await periodChoice('Pick a date')).toBeEnabled());
    await userEvent.click(await periodChoice('Pick a date'));

    const date = await screen.findByLabelText('Date');
    expect(date).toHaveValue('2026-09-26');
    expect(date).toHaveAttribute('max', '2026-09-26');
    fireEvent.change(date, { target: { value: '2026-09-10' } });

    await waitFor(() =>
      expect(lastRange(requests)).toEqual({ from: '2026-09-10', to: '2026-09-10' }),
    );
    expect(await screen.findByText('Hours on this day')).toBeInTheDocument();
    expect(await periodChoice('Pick a date')).toBeChecked();
    expect(screen.queryByLabelText('From')).not.toBeInTheDocument();
  });

  it('opens on Pick a date when the address holds one day that is not today', async () => {
    stubDays();

    renderAppAt('/admin/dashboard?from=2026-09-10&to=2026-09-10');

    // Whether a day is today is only known once the company timezone has loaded.
    await waitFor(async () => expect(await periodChoice('Pick a date')).toBeChecked());
    expect(await screen.findByLabelText('Date')).toHaveValue('2026-09-10');
  });

  it('offers Today on the Team Dashboard too', async () => {
    stubApi({ role: 'team_lead', team: MERN }, (request) =>
      request.path === '/reports/team-dashboard' ? respond(200, dashboard(MERN)) : undefined,
    );

    renderAppAt('/team/dashboard');

    expect(await periodChoice('Today')).toBeInTheDocument();
    expect(await periodChoice('Pick a date')).toBeInTheDocument();
  });

  it('opens the date fields on the range in view when Custom range is chosen, and applies edits', async () => {
    const requests = stubCompanyDashboard();

    renderAppAt('/admin/dashboard');
    await screen.findByText(/Figures for every team, 1–30 Sep 2026/);
    await waitFor(async () => expect(await periodChoice('Custom range')).toBeEnabled());
    await userEvent.click(await periodChoice('Custom range'));

    const from = await screen.findByLabelText('From');
    expect(from).toHaveValue('2026-09-01');
    expect(screen.getByLabelText('To')).toHaveValue('2026-09-30');
    expect(await periodChoice('Custom range')).toBeChecked();

    fireEvent.change(from, { target: { value: '2026-09-10' } });

    await waitFor(() =>
      expect(lastRange(requests)).toEqual({ from: '2026-09-10', to: '2026-09-30' }),
    );
    expect(await periodChoice('Custom range')).toBeChecked();
  });

  it('opens on Custom range when the address holds a range that is not a period', async () => {
    stubCompanyDashboard();

    renderAppAt('/admin/dashboard?from=2026-08-05&to=2026-08-20');

    expect(await periodChoice('Custom range')).toBeChecked();
    expect(await screen.findByLabelText('From')).toHaveValue('2026-08-05');
    expect(screen.getByLabelText('To')).toHaveValue('2026-08-20');
  });

  it('leaves Custom range when a period is chosen, and hides the date fields again', async () => {
    stubCompanyDashboard();

    renderAppAt('/admin/dashboard?from=2026-08-05&to=2026-08-20');
    await screen.findByLabelText('From');
    await waitFor(async () => expect(await periodChoice('This week')).toBeEnabled());
    await userEvent.click(await periodChoice('This week'));

    await waitFor(() => expect(screen.queryByLabelText('From')).not.toBeInTheDocument());
    expect(await periodChoice('This week')).toBeChecked();
  });
});
