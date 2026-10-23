export const TEAM_STATUSES = ['active', 'inactive'] as const;
export type TeamStatus = (typeof TEAM_STATUSES)[number];

export const TEAM_STATUS_LABELS: Readonly<Record<TeamStatus, string>> = {
  active: 'Active',
  inactive: 'Inactive',
};
