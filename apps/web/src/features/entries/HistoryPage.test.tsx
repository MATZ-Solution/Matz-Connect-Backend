import { screen, within } from '@testing-library/react';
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
    for (const header of ['Date', 'Type', 'Project / skill', 'Hours', 'Status']) {
      expect(within(table).getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    const row = await within(table).findByRole('row', { name: /20 Sep 2026/ });
    expect(row).toHaveTextContent('Project Work');
    expect(row).toHaveTextContent('Website');
    expect(row).toHaveTextContent('1.50');
    expect(row).toHaveTextContent('In Progress');
  });
});
