import type { Role } from '@matz/shared';
import { screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi, type StubRequest } from '../test/api-stub';
import {
  ALI,
  MERN,
  auditRecordFixture,
  dashboardFixture,
  employeeFixture,
  entryFixture,
  profileFixture,
  projectFixture,
  skillFixture,
  teamFixture,
  teamMemberFixture,
} from '../test/fixtures';
import { renderAppAt } from '../test/render';

/**
 * NFR14 (D23): automated accessibility checks on every screen of the Section 4 site map, each as
 * the role that uses it, with realistic data on screen. A serious or critical axe finding fails.
 *
 * jsdom does not lay pages out, so axe cannot measure colour contrast here. Contrast comes from
 * the theme tokens (text and chart colours were checked in both schemes) and is confirmed with
 * Lighthouse on staging.
 */

const AXE_OPTIONS: axe.RunOptions = {
  resultTypes: ['violations'],
  rules: { 'color-contrast': { enabled: false } },
};
const BLOCKING_IMPACTS: readonly axe.ImpactValue[] = ['serious', 'critical'];

/** Fake API data for every screen. */
function handler(request: StubRequest): Response | undefined {
  const { path } = request;
  const json = (body: unknown) => respond(200, body);
  if (path === '/me/entries' || path.endsWith('/entries')) return json(page([entryFixture]));
  if (path === '/me/entries/filters') return json({ data: { projects: [], skills: [] } });
  if (path === '/me/entry-options') {
    return json({
      data: {
        projects: [{ ...projectFixture, ownTeam: true }],
        skills: [{ id: skillFixture.id, name: skillFixture.name, category: skillFixture.category }],
      },
    });
  }
  // A person's overview: my own, a team member's and any employee's.
  if (path.endsWith('/profile')) return json({ data: profileFixture() });
  if (path === '/reports/team-dashboard') return json({ data: dashboardFixture(MERN) });
  if (path === '/reports/company-dashboard') return json({ data: dashboardFixture(null) });
  if (path === '/team/members') return json({ data: [teamMemberFixture] });
  if (path === '/employees') return json(page([employeeFixture]));
  if (path === `/employees/${ALI.id}`) return json({ data: employeeFixture });
  if (path === '/teams') return json(page([teamFixture]));
  if (path === '/teams/options') return json({ data: [MERN] });
  if (path === '/projects') return json(page([projectFixture]));
  if (path === '/skills') return json(page([skillFixture]));
  if (path === '/audit-log') return json(page([auditRecordFixture]));
  return undefined;
}

interface Screen {
  path: string;
  /** Who uses the screen; null for the signed-out screens. */
  role: Role | null;
  /** The page's h1, which shows the screen has rendered. */
  heading: string;
}

const SCREENS: readonly Screen[] = [
  { path: '/login', role: null, heading: 'Sign in' },
  { path: '/forgot-password', role: null, heading: 'Forgot your password?' },
  { path: '/welcome#token=invitation-token', role: null, heading: 'Set your password' },
  { path: '/', role: 'employee', heading: 'Today' },
  { path: '/entries/new', role: 'employee', heading: 'New log entry' },
  { path: '/history', role: 'employee', heading: 'My history' },
  { path: '/profile', role: 'employee', heading: 'My profile' },
  { path: '/profile/account', role: 'employee', heading: 'My profile' },
  { path: '/team/dashboard', role: 'team_lead', heading: 'Team dashboard' },
  { path: '/team/members', role: 'team_lead', heading: 'Team members' },
  { path: `/team/members/${ALI.id}`, role: 'team_lead', heading: ALI.name },
  { path: `/team/members/${ALI.id}/overview`, role: 'team_lead', heading: ALI.name },
  { path: '/admin/dashboard', role: 'admin', heading: 'Company dashboard' },
  { path: '/admin/reports', role: 'admin', heading: 'Reports & export' },
  { path: '/admin/employees', role: 'admin', heading: 'Employees' },
  { path: `/admin/employees/${ALI.id}/entries`, role: 'admin', heading: ALI.name },
  { path: `/admin/employees/${ALI.id}/overview`, role: 'admin', heading: ALI.name },
  { path: '/admin/teams', role: 'admin', heading: 'Teams' },
  { path: '/admin/projects', role: 'admin', heading: 'Projects' },
  { path: '/admin/skills', role: 'admin', heading: 'Skills' },
  { path: '/admin/audit-log', role: 'admin', heading: 'Audit log' },
];

function describeViolation(violation: axe.Result): string {
  const targets = violation.nodes.map((node) => node.target.join(' ')).slice(0, 3);
  return `${violation.impact ?? 'unknown'} ${violation.id}: ${violation.help} (${targets.join('; ')})`;
}

// Every screen is loaded once up front, so compile time stays out of each test's waits.
beforeAll(async () => {
  await Promise.all([
    import('../features/entries/HistoryPage'),
    import('../features/profile/ProfilePage'),
    import('../features/reports/TeamDashboardPage'),
    import('../features/reports/CompanyDashboardPage'),
    import('../features/reports/ReportsPage'),
    import('../features/team/TeamMembersPage'),
    import('../features/team/MemberHistoryPage'),
    import('../features/team/MemberOverviewPage'),
    import('../features/admin/employees/EmployeesPage'),
    import('../features/admin/employees/EmployeeEntriesPage'),
    import('../features/admin/employees/EmployeeOverviewPage'),
    import('../features/admin/teams/TeamsPage'),
    import('../features/admin/projects/ProjectsPage'),
    import('../features/admin/skills/SkillsPage'),
    import('../features/admin/audit/AuditLogPage'),
  ]);
}, 120_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('accessibility of every screen (NFR14, D23)', () => {
  it.each(SCREENS)(
    '$path for $role has no serious or critical issues',
    async ({ path, role, heading }) => {
      stubApi(role && { role, team: role === 'admin' ? null : MERN }, handler);

      renderAppAt(path);
      await screen.findByRole('heading', { level: 1, name: heading });
      // Check the screen with its data, not its loading placeholders.
      await waitFor(() =>
        expect(screen.queryAllByRole('status', { name: /^Loading/ })).toHaveLength(0),
      );

      const results = await axe.run(document.body, AXE_OPTIONS);
      const blocking = results.violations.filter(
        (violation) => violation.impact && BLOCKING_IMPACTS.includes(violation.impact),
      );
      expect(blocking.map(describeViolation)).toEqual([]);
    },
  );
});
