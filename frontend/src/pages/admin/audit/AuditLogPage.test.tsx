import type { AuditRecordDto } from '@matz/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi } from '../../../test/api-stub';
import { renderAppAt } from '../../../test/render';

const CORRECTION: AuditRecordDto = {
  id: '64b7f0c2a1b2c3d4e5f60941',
  action: 'entry.corrected',
  actor: { id: '64b7f0c2a1b2c3d4e5f60718', name: 'The CTO' },
  target: {
    type: 'entry',
    id: '64b7f0c2a1b2c3d4e5f60932',
    label: 'Ali Raza · 2026-08-10 09:00–10:00',
  },
  before: { endTime: '10:00', hours: 1 },
  after: { endTime: '11:30', hours: 2.5 },
  createdAt: '2026-09-24T09:05:00.000Z',
};

beforeAll(async () => {
  await import('./AuditLogPage');
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Audit Log (ADM13, D11)', () => {
  it('shows who changed what and when, with the values before and after, and no way to edit', async () => {
    stubApi({ role: 'admin' }, (request) =>
      request.path === '/audit-log' ? respond(200, page([CORRECTION])) : undefined,
    );

    renderAppAt('/admin/audit-log');

    const table = await screen.findByRole('table', { name: 'Audit log' });
    const row = await within(table).findByRole('row', { name: /The CTO/ });
    expect(row).toHaveTextContent('24 Sep 2026, 14:05');
    expect(row).toHaveTextContent('Entry corrected');
    expect(row).toHaveTextContent('Ali Raza · 10 Aug 2026 09:00–10:00');
    expect(row).toHaveTextContent('End10:00 → 11:30');
    expect(row).toHaveTextContent('Hours1h → 2h 30m');
    expect(within(table).queryByRole('button', { name: /Actions/ })).not.toBeInTheDocument();
  });

  it('keeps a deleted entry to one line until its details are asked for (DEC-070)', async () => {
    const deleted: AuditRecordDto = {
      ...CORRECTION,
      action: 'entry.deleted',
      target: { ...CORRECTION.target, label: 'Ali Raza · 2026-11-29 02:28–03:28' },
      before: {
        entryType: 'bench',
        project: null,
        skill: null,
        description: 'Test',
        startTime: '02:28',
        endTime: '03:28',
        hours: 1,
        status: 'completed',
        notes: 'Hi',
      },
      after: null,
    };
    stubApi({ role: 'admin' }, (request) =>
      request.path === '/audit-log' ? respond(200, page([deleted])) : undefined,
    );

    renderAppAt('/admin/audit-log');

    const row = await screen.findByRole('row', { name: /The CTO/ });
    expect(row).toHaveTextContent('Ali Raza · 29 Nov 2026 02:28–03:28');
    expect(row).toHaveTextContent('Bench · 1h');
    expect(within(row).queryByText('Notes')).not.toBeInTheDocument();

    await userEvent.click(within(row).getByRole('button', { name: 'Details' }));

    expect(within(row).getByText('Notes').nextSibling).toHaveTextContent('Hi');
    // Nothing came after, so there are no arrows, and fields that were empty are left out.
    expect(row).not.toHaveTextContent('→');
    expect(within(row).queryByText('Project')).not.toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Hide details' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('filters by the kind of change', async () => {
    const requests = stubApi({ role: 'admin' }, (request) =>
      request.path === '/audit-log' ? respond(200, page([])) : undefined,
    );

    renderAppAt('/admin/audit-log');
    await userEvent.click(await screen.findByRole('combobox', { name: /^Change/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Entry deleted' }));

    expect(await screen.findByText('No changes match these filters.')).toBeInTheDocument();
    expect(requests.at(-1)?.query.get('action')).toBe('entry.deleted');
  });

  it('is not offered to a Team Lead (ADM13)', async () => {
    stubApi({ role: 'team_lead', team: { id: '64b7f0c2a1b2c3d4e5f60901', name: 'MERN' } });

    renderAppAt('/admin/audit-log');

    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument();
  });
});
