import type { EntityRef, LogEntryDto, TeamMemberDto } from '@matz/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi } from '../../test/api-stub';
import { renderAppAt } from '../../test/render';

const MERN: EntityRef = { id: '64b7f0c2a1b2c3d4e5f60901', name: 'MERN Stack' };
const BEA: TeamMemberDto = {
  id: '64b7f0c2a1b2c3d4e5f60911',
  name: 'Bea',
  role: 'employee',
  status: 'onboarding',
};
const CARL: TeamMemberDto = {
  id: '64b7f0c2a1b2c3d4e5f60912',
  name: 'Carl',
  role: 'employee',
  status: 'deactivated',
};

const entry: LogEntryDto = {
  id: '64b7f0c2a1b2c3d4e5f60921',
  date: '2026-09-20',
  entryType: 'meeting',
  project: null,
  skill: null,
  withTeam: null,
  category: null,
  description: 'Sprint planning',
  startTime: '09:00',
  endTime: '10:00',
  minutes: 60,
  hours: 1,
  days: null,
  status: 'completed',
  notes: null,
  editable: false,
  createdAt: '2026-09-20T05:00:00.000Z',
  updatedAt: '2026-09-20T05:00:00.000Z',
};

beforeAll(async () => {
  await Promise.all([import('./TeamMembersPage'), import('./MemberHistoryPage')]);
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Team Members (TL03) and a member history (TL04)', () => {
  it("lists a Team Lead's members with their status, each opening a read-only history", async () => {
    const requests = stubApi({ role: 'team_lead', team: MERN }, (request) => {
      if (request.path === '/team/members') return respond(200, { data: [BEA, CARL] });
      if (request.path === `/team/members/${BEA.id}/entries`) return respond(200, page([entry]));
      return undefined;
    });

    renderAppAt('/team/members');

    const table = await screen.findByRole('table', { name: 'Team members' });
    expect(await within(table).findByRole('row', { name: /Bea/ })).toHaveTextContent('Onboarding');
    expect(within(table).getByRole('row', { name: /Carl/ })).toHaveTextContent('Deactivated');

    await userEvent.click(within(table).getByRole('link', { name: 'Bea' }));

    expect(await screen.findByRole('heading', { name: 'Bea', level: 1 })).toBeInTheDocument();
    const history = await screen.findByRole('table', { name: 'Entries by Bea' });
    expect(
      await within(history).findByRole('row', { name: /Sprint planning/ }),
    ).toBeInTheDocument();
    // Read-only (TL04): no edit or delete actions on another person's entries.
    expect(within(history).queryByRole('button', { name: /Actions for/ })).not.toBeInTheDocument();
    expect(requests.at(-1)?.path).toBe(`/team/members/${BEA.id}/entries`);
  });

  it('asks an Admin to choose a team, and keeps it when opening a member (D20)', async () => {
    const requests = stubApi({ role: 'admin' }, (request) => {
      if (request.path === '/teams/options') return respond(200, { data: [MERN] });
      if (request.path === '/team/members') return respond(200, { data: [BEA] });
      if (request.path === `/team/members/${BEA.id}/entries`) return respond(200, page([]));
      return undefined;
    });

    renderAppAt('/team/members');

    expect(await screen.findByText('Choose a team to see its members.')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('combobox', { name: /^Team/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'MERN Stack' }));
    await userEvent.click(await screen.findByRole('link', { name: 'Bea' }));

    expect(await screen.findByText('No entries have been logged yet.')).toBeInTheDocument();
    const historyRequest = requests.find((request) => request.path.endsWith('/entries'));
    expect(historyRequest?.query.get('teamId')).toBe(MERN.id);
  });
});
