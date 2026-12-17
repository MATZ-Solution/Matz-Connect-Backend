import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi, type StubRequest } from '../../../test/api-stub';
import { MERN, employeeFixture } from '../../../test/fixtures';
import { renderAppAt } from '../../../test/render';

beforeAll(async () => {
  await import('./EmployeesPage');
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

function openEmployees() {
  const requests = stubApi({ role: 'admin' }, (request) => {
    if (request.path === '/employees') return respond(200, page([employeeFixture]));
    if (request.path === '/teams/options') return respond(200, { data: [MERN] });
    if (request.path.endsWith('/password')) return new Response(null, { status: 204 });
    return undefined;
  });
  renderAppAt('/admin/employees');
  return requests;
}

async function openAddEmployee() {
  openEmployees();
  await userEvent.click(await screen.findByRole('button', { name: 'Add employee' }));
  return screen.findByRole('dialog', { name: 'Add employee' });
}

describe('identity details when adding someone (DEC-082)', () => {
  it('shows each person’s employee ID', async () => {
    openEmployees();

    expect(await screen.findByText('EMP07')).toBeInTheDocument();
  });

  it('shapes the CNIC as it is typed, digits only, dashes put in', async () => {
    const dialog = await openAddEmployee();
    const cnic = within(dialog).getByLabelText<HTMLInputElement>('CNIC number');

    await userEvent.type(cnic, '3520212345671999');

    expect(cnic).toHaveValue('35202-1234567-1');
  });

  it('says in red when a CNIC character is refused', async () => {
    const dialog = await openAddEmployee();

    await userEvent.type(within(dialog).getByLabelText('CNIC number'), '352a');

    expect(
      within(dialog).getByText('Only numbers: the dashes go in by themselves'),
    ).toBeInTheDocument();
  });

  it('refuses a CNIC that is not a real one, before anything is sent', async () => {
    const dialog = await openAddEmployee();

    await userEvent.type(within(dialog).getByLabelText('CNIC number'), '0520212345671');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add and invite' }));

    expect(
      await within(dialog).findByText('Enter a valid CNIC: 13 digits as 12345-1234567-1'),
    ).toBeInTheDocument();
  });

  it('asks for the CNIC, contact number and both addresses, but not the date of birth', async () => {
    const dialog = await openAddEmployee();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Add and invite' }));

    for (const label of ['CNIC number', 'Contact number', 'Current address', 'Permanent address']) {
      await waitFor(() =>
        expect(within(dialog).getByLabelText(label)).toHaveAttribute('aria-invalid', 'true'),
      );
    }
    const dateOfBirth = within(dialog).getByRole('group', { name: 'Date of birth (optional)' });
    expect(within(dateOfBirth).getByRole('combobox', { name: 'Year' })).not.toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});

describe('the Admin sets a new password (DEC-082)', () => {
  it('sends it from the row menu, after the same password checks as anywhere', async () => {
    const requests: StubRequest[] = openEmployees();
    await userEvent.click(await screen.findByRole('button', { name: /Actions for/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Set new password' }));
    const dialog = await screen.findByRole('dialog', { name: /Set a new password/ });

    await userEvent.type(within(dialog).getByLabelText('New password'), 'abc');
    expect(
      await within(dialog).findByText('Needs 8 or more characters, a number and a symbol'),
    ).toBeInTheDocument();

    await userEvent.clear(within(dialog).getByLabelText('New password'));
    await userEvent.type(within(dialog).getByLabelText('New password'), 'Fresh-start-42');
    await userEvent.type(within(dialog).getByLabelText('Confirm new password'), 'Fresh-start-42');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Set password' }));

    await waitFor(() =>
      expect(requests.find((request) => request.path.endsWith('/password'))?.body).toEqual({
        password: 'Fresh-start-42',
      }),
    );
  });
});
