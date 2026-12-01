import { describe, expect, it } from 'vitest';
import { PERMISSIONS, hasPermission, permissionsFor, type Permission } from './permissions.js';
import { ROLES, type Role } from './roles.js';

const EVERY_ROLE: readonly Role[] = ['employee', 'team_lead', 'admin'];

// SRS Section 2 capability table, plus D10 (entry corrections) and D11 (audit log).
// Data scope ("own team only" vs "all") is enforced separately by the API's query layer.
const CAPABILITY_MATRIX: ReadonlyArray<readonly [Permission, readonly Role[]]> = [
  [PERMISSIONS.ENTRIES_LOG_OWN, EVERY_ROLE],
  [PERMISSIONS.ENTRIES_EDIT_OWN, EVERY_ROLE],
  [PERMISSIONS.ENTRIES_VIEW_OWN, EVERY_ROLE],
  [PERMISSIONS.TEAM_DASHBOARD_VIEW, ['team_lead', 'admin']],
  [PERMISSIONS.TEAM_ENTRIES_VIEW, ['team_lead', 'admin']],
  [PERMISSIONS.COMPANY_DASHBOARD_VIEW, ['admin']],
  [PERMISSIONS.EMPLOYEES_MANAGE, ['admin']],
  [PERMISSIONS.TEAMS_MANAGE, ['admin']],
  [PERMISSIONS.PROJECTS_MANAGE, ['admin']],
  [PERMISSIONS.SKILLS_MANAGE, ['admin']],
  [PERMISSIONS.ENTRY_CATEGORIES_MANAGE, ['admin']],
  [PERMISSIONS.REPORTS_EXPORT, ['team_lead', 'admin']],
  [PERMISSIONS.ENTRIES_CORRECT_ANY, ['admin']],
  [PERMISSIONS.AUDIT_LOG_VIEW, ['admin']],
  [PERMISSIONS.PHONE_ALERTS_MANAGE, ['admin']],
];

describe('role permissions (SRS Section 2)', () => {
  it.each(CAPABILITY_MATRIX)('%s is granted to exactly %j', (permission, grantedRoles) => {
    for (const role of ROLES) {
      expect(hasPermission(role, permission), `${role} → ${permission}`).toBe(
        grantedRoles.includes(role),
      );
    }
  });

  it('has a matrix row for every defined permission', () => {
    const tested = new Set(CAPABILITY_MATRIX.map(([permission]) => permission));
    expect(tested).toEqual(new Set(Object.values(PERMISSIONS)));
  });

  it('lists the permissions of a role', () => {
    expect(permissionsFor('employee')).toEqual([
      PERMISSIONS.ENTRIES_LOG_OWN,
      PERMISSIONS.ENTRIES_EDIT_OWN,
      PERMISSIONS.ENTRIES_VIEW_OWN,
    ]);
  });
});
