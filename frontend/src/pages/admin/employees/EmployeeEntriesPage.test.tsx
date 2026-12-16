import type { EmployeeDto, LogEntryDto } from '@matz/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi } from '../../../test/api-stub';
import { renderAppAt } from '../../../test/render';

const ALI: EmployeeDto = {
  id: '64b7f0c2a1b2c3d4e5f60931',
  name: 'Ali Raza',
  email: 'ali@matz.test',
  role: 'employee',
  status: 'active',
  team: { id: '64b7f0c2a1b2c3d4e5f60901', name: 'MERN Stack' },
  joinedAt: '2026-01-05',
  invitationPending: false,
  employeeCode: 'EMP07',
  cnic: null,
  phone: null,
  currentAddress: null,
  permanentAddress: null,
  dateOfBirth: null,
  createdAt: '2026-01-05T05:00:00.000Z',
  updatedAt: '2026-01-05T05:00:00.000Z',
};

/** Logged weeks ago: locked to its owner (EMP15), but an Admin can still correct it (ADM12). */
const OLD_ENTRY: LogEntryDto = {
  id: '64b7f0c2a1b2c3d4e5f60932',
  date: '2026-08-10',
  entryType: 'meeting',
  project: null,
  skill: null,
  withTeam: null,
  category: null,
  description: 'Client call',
  startTime: '09:00',
  endTime: '10:00',
  minutes: 60,
  hours: 1,
  days: null,
  status: 'completed',
  notes: null,
  editable: true,
  createdAt: '2026-08-10T05:00:00.000Z',
  updatedAt: '2026-08-10T05:00:00.000Z',
};

const ENTRIES_PATH = `/employees/${ALI.id}/entries`;

beforeAll(async () => {
  await import('./EmployeeEntriesPage');
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubAdminApi() {
  return stubApi({ role: 'admin', name: 'The CTO' }, (request) => {
    if (request.path === `/employees/${ALI.id}`) return respond(200, { data: ALI });
    if (request.path === ENTRIES_PATH && request.method === 'GET') {
      return respond(200, page([OLD_ENTRY]));
    }
    if (request.path === '/me/entry-options') {
      return respond(200, { data: { projects: [], skills: [] } });
    }
    if (request.path === `${ENTRIES_PATH}/${OLD_ENTRY.id}` && request.method === 'PUT') {
      return respond(200, {
        data: { ...OLD_ENTRY, ...(request.body as object), updatedAt: '2026-09-24T05:00:00.000Z' },
        meta: { dayTotalHours: 1, warnings: [] },
      });
    }
    if (request.path === `${ENTRIES_PATH}/${OLD_ENTRY.id}` && request.method === 'DELETE') {
      return new Response(null, { status: 204 });
    }
    return undefined;
  });
}

async function openActions() {
  const table = await screen.findByRole('table', { name: 'Entries by Ali Raza' });
  await userEvent.click(
    await within(table).findByRole('button', {
      name: 'Actions for the 10 Aug 2026 09:00–10:00 entry',
    }),
  );
}

describe("an employee's history for an Admin (ADM04, ADM12)", () => {
  it("corrects an entry locked to its owner, sending it to that employee's entries", async () => {
    const requests = stubAdminApi();
    renderAppAt(`/admin/employees/${ALI.id}/entries`);

    expect(await screen.findByRole('heading', { name: 'Ali Raza', level: 1 })).toBeInTheDocument();
    await openActions();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog', { name: "Correct Ali Raza's entry" });
    expect(within(dialog).getByRole('group', { name: 'Entry details' })).toHaveTextContent(
      'Ali Raza',
    );
    const description = within(dialog).getByLabelText('Description');
    await userEvent.clear(description);
    await userEvent.paste('Client call and follow-up');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText(/Entry corrected/)).toBeInTheDocument();
    const correction = requests.find((request) => request.method === 'PUT');
    expect(correction?.path).toBe(`${ENTRIES_PATH}/${OLD_ENTRY.id}`);
    expect(correction?.body).toMatchObject({
      date: '2026-08-10',
      description: 'Client call and follow-up',
    });
  });

  it('deletes an entry after asking, saying the deletion is audited', async () => {
    const requests = stubAdminApi();
    renderAppAt(`/admin/employees/${ALI.id}/entries`);

    await openActions();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const confirm = await screen.findByRole('dialog', { name: "Delete Ali Raza's entry?" });
    expect(confirm).toHaveTextContent('recorded in the audit log');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(requests.find((request) => request.method === 'DELETE')?.path).toBe(
        `${ENTRIES_PATH}/${OLD_ENTRY.id}`,
      ),
    );
  });

  it('is opened from Manage Employees by selecting the name', async () => {
    stubApi({ role: 'admin' }, (request) => {
      if (request.path === '/employees') return respond(200, page([ALI]));
      if (request.path === '/teams/options') return respond(200, { data: [] });
      return undefined;
    });
    renderAppAt('/admin/employees');

    const link = await screen.findByRole('link', { name: 'Ali Raza' }, { timeout: 10_000 });
    expect(link).toHaveAttribute('href', `/admin/employees/${ALI.id}/entries`);
  });
});
