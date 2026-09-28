import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../test/api-stub';
import { renderAppAt } from '../../test/render';

const ADMIN_ID = '64b7f0c2a1b2c3d4e5f60718';

beforeAll(async () => {
  await import('./ProfilePage');
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("changing the Admin's own email (ADM06)", () => {
  it('offers Change email only to the Admin role, not other roles', async () => {
    stubApi({ role: 'employee' });
    renderAppAt('/profile/account');

    await screen.findByRole('heading', { name: 'Account' });
    expect(screen.queryByRole('button', { name: 'Change email' })).not.toBeInTheDocument();
    expect(screen.getByText('To change these details, ask an Admin.')).toBeInTheDocument();
  });

  it("changes the signed-in Admin's own email through the same route Manage Employees uses", async () => {
    const requests = stubApi({ role: 'admin' }, (request) => {
      if (request.method === 'PATCH' && request.path === `/employees/${ADMIN_ID}`) {
        return respond(200, {
          data: {
            id: ADMIN_ID,
            name: 'Signed In',
            email: 'new.address@matzsolutions.com',
            role: 'admin',
            status: 'active',
            team: null,
            joinedAt: '2023-01-01',
          },
        });
      }
      return undefined;
    });
    renderAppAt('/profile/account');

    await userEvent.click(await screen.findByRole('button', { name: 'Change email' }));
    const field = await screen.findByLabelText('Work email');
    await userEvent.clear(field);
    await userEvent.type(field, 'new.address@matzsolutions.com');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    // The new address shows immediately, without waiting on a refetch or a page reload.
    expect(await screen.findByText('new.address@matzsolutions.com')).toBeInTheDocument();
    const patch = requests.find(
      (request) => request.method === 'PATCH' && request.path === `/employees/${ADMIN_ID}`,
    );
    expect(patch?.body).toEqual({ email: 'new.address@matzsolutions.com' });
  });

  it('shows the server\'s "Already in use" error next to the field', async () => {
    stubApi({ role: 'admin' }, (request) =>
      request.method === 'PATCH' && request.path === `/employees/${ADMIN_ID}`
        ? respond(409, {
            status: 409,
            code: 'CONFLICT',
            detail: 'Already in use',
            errors: [{ field: 'email', message: 'Already in use' }],
          })
        : undefined,
    );
    renderAppAt('/profile/account');

    await userEvent.click(await screen.findByRole('button', { name: 'Change email' }));
    const field = await screen.findByLabelText('Work email');
    await userEvent.clear(field);
    await userEvent.type(field, 'taken@matzsolutions.com');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Already in use')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
