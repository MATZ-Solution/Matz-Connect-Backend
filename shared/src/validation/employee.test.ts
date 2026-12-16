import { describe, expect, it } from 'vitest';
import { createEmployeeSchema, updateEmployeeSchema } from './employee.js';

const TEAM_ID = '64b7f0c2a1b2c3d4e5f60718';

const validEmployee = {
  name: '  Ayesha Khan ',
  email: ' Ayesha.Khan@MATZ.io ',
  role: 'employee',
  teamId: TEAM_ID,
  status: 'onboarding',
  joinedAt: '2026-09-01',
  cnic: '35202-1234567-1',
  phone: '0300-1234567',
  currentAddress: 'House 12, Street 4, G-9/2, Islamabad',
  permanentAddress: 'House 7, Mall Road, Lahore',
};

function issuePaths(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  return result.error?.issues.map((issue) => issue.path.join('.')) ?? [];
}

describe('createEmployeeSchema (ADM05)', () => {
  it('normalises the name and email', () => {
    const employee = createEmployeeSchema.parse(validEmployee);
    expect(employee.name).toBe('Ayesha Khan');
    expect(employee.email).toBe('ayesha.khan@matz.io');
  });

  it.each(['employee', 'team_lead'])('requires a team for the %s role (D20)', (role) => {
    const result = createEmployeeSchema.safeParse({ ...validEmployee, role, teamId: null });
    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContain('teamId');
  });

  it('lets an admin have no team (D20)', () => {
    const result = createEmployeeSchema.safeParse({
      ...validEmployee,
      role: 'admin',
      teamId: null,
    });
    expect(result.success).toBe(true);
  });

  it('only allows Onboarding or Active as the starting status (D13)', () => {
    const result = createEmployeeSchema.safeParse({ ...validEmployee, status: 'deactivated' });
    expect(issuePaths(result)).toContain('status');
  });

  it('makes the joined date optional so the server can default it to today', () => {
    const { joinedAt: _joinedAt, ...withoutJoinedAt } = validEmployee;
    expect(createEmployeeSchema.safeParse(withoutJoinedAt).success).toBe(true);
  });

  it('drops fields a client must never set, such as the password hash', () => {
    const employee = createEmployeeSchema.parse({ ...validEmployee, passwordHash: 'x', _id: 'y' });
    expect(employee).not.toHaveProperty('passwordHash');
    expect(employee).not.toHaveProperty('_id');
  });
});

describe('updateEmployeeSchema (ADM06, ADM07)', () => {
  it('accepts a partial change', () => {
    expect(updateEmployeeSchema.parse({ name: 'New Name' })).toEqual({ name: 'New Name' });
  });

  it('accepts deactivation through the status field', () => {
    expect(updateEmployeeSchema.parse({ status: 'deactivated' })).toEqual({
      status: 'deactivated',
    });
  });

  it('rejects an update that changes nothing', () => {
    expect(updateEmployeeSchema.safeParse({}).success).toBe(false);
  });

  it('requires a team when the new role needs one', () => {
    const result = updateEmployeeSchema.safeParse({ role: 'team_lead', teamId: null });
    expect(issuePaths(result)).toContain('teamId');
  });
});
