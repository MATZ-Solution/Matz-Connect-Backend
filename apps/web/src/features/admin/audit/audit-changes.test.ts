import type { AuditRecordDto } from '@matz/shared';
import { describe, expect, it } from 'vitest';
import { describeChanges } from './audit-changes';

const record = (overrides: Partial<AuditRecordDto>): AuditRecordDto => ({
  id: 'a1',
  action: 'entry.corrected',
  actor: { id: 'u1', name: 'The CTO' },
  target: { type: 'entry', id: 'e1', label: 'Ali · 2026-09-20 09:00–10:00' },
  before: null,
  after: null,
  createdAt: '2026-09-24T09:05:00.000Z',
  ...overrides,
});

describe('describeChanges (ADM13)', () => {
  it('lists each changed entry field with readable values before and after', () => {
    const changes = describeChanges(
      record({
        before: { entryType: 'meeting', endTime: '10:00', hours: 1, status: 'in_progress' },
        after: { entryType: 'project_work', endTime: '11:30', hours: 2.5, status: 'completed' },
      }),
    );

    expect(changes).toEqual([
      { field: 'Type', before: 'Meeting', after: 'Project Work' },
      { field: 'End', before: '10:00', after: '11:30' },
      { field: 'Hours', before: '1.00', after: '2.50' },
      { field: 'Status', before: 'In Progress', after: 'Completed' },
    ]);
  });

  it('shows what a deleted entry held', () => {
    const changes = describeChanges(
      record({
        action: 'entry.deleted',
        before: { date: '2026-09-20', project: 'Website', notes: null },
        after: null,
      }),
    );

    expect(changes).toEqual([
      { field: 'Date', before: '20 Sep 2026', after: '—' },
      { field: 'Project', before: 'Website', after: '—' },
      { field: 'Notes', before: '—', after: '—' },
    ]);
  });

  it('reads employee changes: role, team name (not its id) and account status', () => {
    const target = { type: 'employee' as const, id: 'u2', label: 'Ali Raza' };

    expect(
      describeChanges(
        record({
          action: 'employee.role_changed',
          target,
          before: { role: 'employee' },
          after: { role: 'team_lead' },
        }),
      ),
    ).toEqual([{ field: 'Role', before: 'Employee', after: 'Team Lead' }]);
    expect(
      describeChanges(
        record({
          action: 'employee.team_changed',
          target,
          before: { teamId: 't1', teamName: 'MERN' },
          after: { teamId: 't2', teamName: 'Research' },
        }),
      ),
    ).toEqual([{ field: 'Team', before: 'MERN', after: 'Research' }]);
    expect(
      describeChanges(
        record({
          action: 'employee.deactivated',
          target,
          before: { status: 'active' },
          after: { status: 'deactivated' },
        }),
      ),
    ).toEqual([{ field: 'Status', before: 'Active', after: 'Deactivated' }]);
  });

  it('names the link an Admin sent', () => {
    expect(
      describeChanges(
        record({
          action: 'employee.password_reset_sent',
          target: { type: 'employee', id: 'u2', label: 'Ali Raza' },
          before: {},
          after: { purpose: 'reset' },
        }),
      ),
    ).toEqual([{ field: 'Link sent', before: '—', after: 'Password reset' }]);
  });
});
