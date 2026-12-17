import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../../test/api-stub';
import { MERN, employeeFixture } from '../../../test/fixtures';
import { renderAppAt } from '../../../test/render';

beforeAll(async () => {
  await Promise.all([import('./EmployeeDetailsPage'), import('../../profile/ProfilePage')]);
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

const DETAILS = {
  employeeCode: 'EMP07',
  cnic: '35202-1234567-1',
  phone: '0300-1234567',
  currentAddress: 'House 12, Street 4, G-9/2, Islamabad',
  permanentAddress: 'House 7, Mall Road, Lahore',
  dateOfBirth: '1995-04-23',
};

describe('personal details on the pages (DEC-086)', () => {
  it('shows employees their own details on the Personal details tab, to read only', async () => {
    stubApi({ role: 'employee', team: MERN }, (request) =>
      request.path === '/me/details' ? respond(200, { data: DETAILS }) : undefined,
    );

    renderAppAt('/profile/details');

    expect(
      await screen.findByRole('tab', { name: 'Personal details', selected: true }),
    ).toBeInTheDocument();
    const card = (await screen.findByRole('heading', { name: 'Personal details' })).closest(
      '.MuiPaper-root',
    ) as HTMLElement;
    expect(card).toHaveTextContent('EMP07');
    expect(card).toHaveTextContent('35202-•••••••-1');
    expect(card).toHaveTextContent('Only your Admin can change these');
    expect(within(card).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
  });

  it('shows an Admin their own details without the ask-your-Admin note', async () => {
    stubApi({ role: 'admin' }, (request) =>
      request.path === '/me/details' ? respond(200, { data: DETAILS }) : undefined,
    );

    renderAppAt('/profile/details');

    const card = (await screen.findByRole('heading', { name: 'Personal details' })).closest(
      '.MuiPaper-root',
    ) as HTMLElement;
    expect(card).toHaveTextContent('EMP07');
    expect(card).not.toHaveTextContent('Only your Admin can change these');
  });

  it('gives the Admin a Details tab for each employee, with Edit beside it', async () => {
    stubApi({ role: 'admin' }, (request) => {
      if (request.path === `/employees/${employeeFixture.id}`) {
        return respond(200, { data: { ...employeeFixture, ...DETAILS } });
      }
      if (request.path === '/teams/options') return respond(200, { data: [MERN] });
      return undefined;
    });

    renderAppAt(`/admin/employees/${employeeFixture.id}/details`);

    expect(await screen.findByRole('tab', { name: 'Details', selected: true })).toBeInTheDocument();
    expect(screen.getByText('House 7, Mall Road, Lahore')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit details' }));
    const dialog = await screen.findByRole('dialog', { name: `Edit ${employeeFixture.name}` });
    expect(within(dialog).getByLabelText('CNIC number')).toHaveValue('35202-1234567-1');
  });
});
