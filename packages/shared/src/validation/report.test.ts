import { describe, expect, it } from 'vitest';
import { isWorkedTime } from '../domain/entry.js';
import { auditLogQuerySchema, exportQuerySchema, reportQuerySchema } from './report.js';

describe('worked time (D17)', () => {
  it('counts Bench but not Leave/Off as worked hours', () => {
    expect(isWorkedTime('bench')).toBe(true);
    expect(isWorkedTime('project_work')).toBe(true);
    expect(isWorkedTime('leave_off')).toBe(false);
  });
});

describe('reportQuerySchema (Section 7)', () => {
  it('leaves the range empty so the server can default it to this month', () => {
    expect(reportQuerySchema.parse({})).toEqual({});
  });

  it('accepts a team and a date range, and refuses a range that ends before it starts', () => {
    const teamId = '64b7f0c2a1b2c3d4e5f60718';
    expect(reportQuerySchema.parse({ from: '2026-09-01', to: '2026-09-30', teamId })).toEqual({
      from: '2026-09-01',
      to: '2026-09-30',
      teamId,
    });
    const backwards = reportQuerySchema.safeParse({ from: '2026-09-30', to: '2026-09-01' });
    expect(backwards.error?.issues.map((issue) => issue.path.join('.'))).toEqual(['to']);
  });
});

describe('exportQuerySchema (D19)', () => {
  it('offers CSV and Excel only', () => {
    expect(exportQuerySchema.safeParse({ format: 'csv' }).success).toBe(true);
    expect(exportQuerySchema.safeParse({ format: 'xlsx' }).success).toBe(true);
    expect(exportQuerySchema.safeParse({ format: 'pdf' }).success).toBe(false);
  });
});

describe('auditLogQuerySchema (ADM13)', () => {
  it('pages newest first and filters by action', () => {
    expect(auditLogQuerySchema.parse({ action: 'entry.corrected' })).toMatchObject({
      page: 1,
      pageSize: 25,
      action: 'entry.corrected',
    });
    expect(auditLogQuerySchema.safeParse({ action: 'made.up' }).success).toBe(false);
  });
});
