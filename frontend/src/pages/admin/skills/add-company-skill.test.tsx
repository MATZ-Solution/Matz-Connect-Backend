import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../../test/api-stub';
import { renderAppAt } from '../../../test/render';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the Admin adds a company skill (DEC-068)', () => {
  it('sends its name and category from Manage Skills', async () => {
    const requests = stubApi({ role: 'admin' }, (request) => {
      if (request.path !== '/skills') return undefined;
      return request.method === 'POST'
        ? respond(201, { data: { id: 's1', name: 'Docker', category: 'DevOps', owner: null } })
        : respond(200, { data: [], meta: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 } });
    });
    renderAppAt('/admin/skills');

    await userEvent.click(await screen.findByRole('button', { name: 'Add skill' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add company skill' });
    await userEvent.type(within(dialog).getByLabelText('Skill name'), 'Docker');
    await userEvent.type(within(dialog).getByLabelText('Category'), 'DevOps');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add skill' }));

    await waitFor(() =>
      expect(
        requests.find((request) => request.method === 'POST' && request.path === '/skills'),
      ).toBeDefined(),
    );
    const sent = requests.find(
      (request) => request.method === 'POST' && request.path === '/skills',
    );
    expect(sent?.body).toEqual({ name: 'Docker', category: 'DevOps' });
  });
});
