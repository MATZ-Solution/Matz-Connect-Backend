import type { DashboardDto, EntityRef } from '@matz/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { respond, stubApi, type StubRequest } from '../../test/api-stub';
import { renderAppAt } from '../../test/render';

const MERN: EntityRef = { id: '64b7f0c2a1b2c3d4e5f60901', name: 'MERN Stack' };
const ALI: EntityRef = { id: '64b7f0c2a1b2c3d4e5f60902', name: 'Ali Raza' };

function dashboard(team: EntityRef | null): { data: DashboardDto } {
  return {
    data: {
      team,
      range: { from: '2026-09-01', to: '2026-09-30' },
      tiles: {
        hoursThisWeek: 12.5,
        hoursThisMonth: 40,
        activeProjects: 3,
        entriesThisWeek: 9,
        week: { from: '2026-09-21', to: '2026-09-27' },
        month: { from: '2026-09-01', to: '2026-09-30' },
      },
      employeeHours: [
        {
          employee: ALI,
          workedHours: 8,
          hoursByType: {
            project_work: 4,
            learning: 2,
            meeting: 1,
            admin_documentation: 0,
            leave_off: 8,
            bench: 1,
          },
          learningShare: 0.25,
        },
      ],
      projectHours: [
        {
          project: { id: '64b7f0c2a1b2c3d4e5f60903', name: 'Website' },
          team: MERN,
          hours: 4,
          entries: 2,
        },
      ],
      learning: [
        {
          employee: ALI,
          learningHours: 2,
          sessions: 1,
          completedSkills: 1,
          averageHoursPerCompletedSkill: 2,
        },
      ],
      skills: [
        {
          skill: { id: '64b7f0c2a1b2c3d4e5f60904', name: 'React' },
          category: 'MERN / Dev',
          learningHours: 2,
          sessions: 1,
          completions: 1,
          averageHoursPerCompletedSkill: 2,
        },
      ],
    },
  };
}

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
    expect(within(tiles).getByText('Hours this week').parentElement).toHaveTextContent('12.50');
    expect(within(tiles).getByText('Active projects').parentElement).toHaveTextContent('3');

    const hours = screen.getByRole('table', { name: 'Hours per member' });
    const row = within(hours).getByRole('row', { name: /Ali Raza/ });
    expect(row).toHaveTextContent('8.00');
    expect(row).toHaveTextContent('25.0%');
    expect(
      within(hours).getByRole('columnheader', { name: 'Leave/Off (not worked)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Hours per project' })).toHaveTextContent('Website');
    expect(screen.getByRole('table', { name: 'Learning per member' })).toHaveTextContent('2.00');
    // The Skill Summary is company-wide (Section 7), so a team's dashboard leaves it out.
    expect(screen.queryByRole('table', { name: 'Skills' })).not.toBeInTheDocument();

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

    for (const table of [
      'Hours per member',
      'Hours per project',
      'Learning per member',
      'Skills',
    ]) {
      expect(await screen.findByRole('table', { name: table })).toBeInTheDocument();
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
