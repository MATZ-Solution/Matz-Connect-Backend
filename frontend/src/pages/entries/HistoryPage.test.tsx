import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi } from '../../test/api-stub';
import { MERN, entryFixture } from '../../test/fixtures';
import { renderAppAt } from '../../test/render';

beforeAll(async () => {
  await import('./HistoryPage');
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('My History (EMP13)', () => {
  it('shows the date, type, project or skill, hours and status of each entry', async () => {
    stubApi({ role: 'employee', team: MERN }, (request) => {
      if (request.path === '/me/entries') return respond(200, page([entryFixture]));
      if (request.path === '/me/entries/filters') {
        return respond(200, { data: { projects: [], skills: [] } });
      }
      return undefined;
    });

    renderAppAt('/history');

    const table = await screen.findByRole('table', { name: 'My entries' });
    for (const header of ['Time', 'Type', 'Project / skill / team', 'Duration', 'Status']) {
      expect(within(table).getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    // DEC-046: the date and the day's total head the day's entries.
    const day = await within(table).findByRole('rowheader', { name: /20 Sep 2026/ });
    expect(day).toHaveTextContent('Total 1h 30m');
    const row = within(table).getByRole('row', { name: /09:00–10:30/ });
    expect(row).toHaveTextContent('Project Work');
    expect(row).toHaveTextContent('Website');
    expect(row).toHaveTextContent('1h 30m');
    expect(row).toHaveTextContent('In Progress');
  });
});

describe('My History filters (EMP14)', () => {
  it('clears every filter at once', async () => {
    const requests = stubApi({ role: 'employee', team: MERN }, (request) => {
      if (request.path === '/me/entries') return respond(200, page([entryFixture]));
      if (request.path === '/me/entries/filters') {
        return respond(200, { data: { projects: [], skills: [] } });
      }
      return undefined;
    });
    renderAppAt('/history?from=2026-09-01&projectId=64b7f0c2a1b2c3d4e5f60801');

    await userEvent.click(await screen.findByRole('button', { name: 'Clear filters' }));

    await waitFor(() => {
      const last = requests.filter((request) => request.path === '/me/entries').at(-1);
      expect(last?.query.get('from')).toBeNull();
      expect(last?.query.get('projectId')).toBeNull();
    });
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });
});
