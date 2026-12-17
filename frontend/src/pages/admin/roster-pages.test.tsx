import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi } from '../../test/api-stub';
import {
  ALI,
  MERN,
  employeeFixture,
  projectFixture,
  skillFixture,
  teamFixture,
} from '../../test/fixtures';
import { renderAppAt } from '../../test/render';

beforeAll(async () => {
  await Promise.all([
    import('./employees/EmployeesPage'),
    import('./teams/TeamsPage'),
    import('./projects/ProjectsPage'),
    import('./skills/SkillsPage'),
  ]);
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubRoster() {
  stubApi({ role: 'admin' }, (request) => {
    const json = (body: unknown) => respond(200, body);
    if (request.path === '/employees') return json(page([employeeFixture]));
    if (request.path === '/teams') return json(page([teamFixture]));
    if (request.path === '/teams/options') return json({ data: [MERN] });
    if (request.path === '/projects') return json(page([projectFixture]));
    if (request.path === '/skills') return json(page([skillFixture]));
    return undefined;
  });
}

describe('the roster tables show what Section 5 lists', () => {
  it.each([
    [
      '/admin/employees',
      'Employees',
      ['ID', 'Name and email', 'Team and role', 'Status'],
      ALI.name,
    ],
    ['/admin/teams', 'Teams', ['Team', 'Members', 'Status'], MERN.name],
    ['/admin/projects', 'Projects', ['Project', 'Team', 'Status'], projectFixture.name],
    ['/admin/skills', 'Skills', ['Skill', 'Owner', 'Category', 'Status'], skillFixture.name],
  ])('%s (ADM05, ADM09, ADM10, ADM11)', async (path, caption, headers, rowName) => {
    stubRoster();

    renderAppAt(path);

    const table = await screen.findByRole('table', { name: caption });
    for (const header of headers) {
      expect(within(table).getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(await within(table).findByRole('row', { name: new RegExp(rowName) })).toBeVisible();
  });

  it('offers a password reset for each employee (ADM08)', async () => {
    stubRoster();
    renderAppAt('/admin/employees');

    const table = await screen.findByRole('table', { name: 'Employees' });
    await userEvent.click(
      await within(table).findByRole('button', { name: `Actions for ${ALI.name}` }),
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Send password reset link' }),
    ).toBeInTheDocument();
  });
});
