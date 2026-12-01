import type { Role } from './roles.js';

/**
 * Capabilities from the SRS Section 2 table, plus D10 (entry corrections) and D11 (audit log).
 * Permissions say what a role may do; which records it may see (own entries, own team, all)
 * is a separate data-scope rule applied in the API's database queries (Section 8).
 */
export const PERMISSIONS = {
  ENTRIES_LOG_OWN: 'entries:log-own',
  ENTRIES_EDIT_OWN: 'entries:edit-own',
  ENTRIES_VIEW_OWN: 'entries:view-own',
  TEAM_DASHBOARD_VIEW: 'team-dashboard:view',
  TEAM_ENTRIES_VIEW: 'team-entries:view',
  COMPANY_DASHBOARD_VIEW: 'company-dashboard:view',
  /** Covers adding, editing and deactivating employees, and assigning teams and roles. */
  EMPLOYEES_MANAGE: 'employees:manage',
  TEAMS_MANAGE: 'teams:manage',
  PROJECTS_MANAGE: 'projects:manage',
  SKILLS_MANAGE: 'skills:manage',
  /** DEC-040: the Admin's own entry categories. */
  ENTRY_CATEGORIES_MANAGE: 'entry-categories:manage',
  REPORTS_EXPORT: 'reports:export',
  ENTRIES_CORRECT_ANY: 'entries:correct-any',
  AUDIT_LOG_VIEW: 'audit-log:view',
  /** DEC-081: alerts on the Admin's own phone when logs are waiting that they have not seen. */
  PHONE_ALERTS_MANAGE: 'phone-alerts:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const EMPLOYEE_PERMISSIONS: readonly Permission[] = [
  PERMISSIONS.ENTRIES_LOG_OWN,
  PERMISSIONS.ENTRIES_EDIT_OWN,
  PERMISSIONS.ENTRIES_VIEW_OWN,
];

const TEAM_LEAD_PERMISSIONS: readonly Permission[] = [
  ...EMPLOYEE_PERMISSIONS,
  PERMISSIONS.TEAM_DASHBOARD_VIEW,
  PERMISSIONS.TEAM_ENTRIES_VIEW,
  PERMISSIONS.REPORTS_EXPORT,
];

const ADMIN_PERMISSIONS: readonly Permission[] = Object.values(PERMISSIONS);

const ROLE_PERMISSIONS: Readonly<Record<Role, ReadonlySet<Permission>>> = {
  employee: new Set(EMPLOYEE_PERMISSIONS),
  team_lead: new Set(TEAM_LEAD_PERMISSIONS),
  admin: new Set(ADMIN_PERMISSIONS),
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function permissionsFor(role: Role): Permission[] {
  return [...ROLE_PERMISSIONS[role]];
}
