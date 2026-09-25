/** Section 2: every person has exactly one role; a Team Lead is an Employee with role team_lead. */
export const ROLES = ['employee', 'team_lead', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Readonly<Record<Role, string>> = {
  employee: 'Employee',
  team_lead: 'Team Lead',
  admin: 'Admin',
};

/** D20: Admin accounts do not require a team; every other role belongs to one. */
export function roleRequiresTeam(role: Role): boolean {
  return role !== 'admin';
}
