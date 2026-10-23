export const PROJECT_STATUSES = ['active', 'dormant', 'starting', 'reviving', 'completed'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_LABELS: Readonly<Record<ProjectStatus, string>> = {
  active: 'Active',
  dormant: 'Dormant',
  starting: 'Starting',
  reviving: 'Reviving',
  completed: 'Completed',
};

/**
 * D14: new entries can be logged against these projects; Dormant and Completed projects are
 * hidden from new entries. The "active projects" dashboard tile counts the same statuses.
 */
export const OPEN_PROJECT_STATUSES = [
  'active',
  'starting',
  'reviving',
] as const satisfies readonly ProjectStatus[];

export function isProjectOpen(status: ProjectStatus): boolean {
  return (OPEN_PROJECT_STATUSES as readonly ProjectStatus[]).includes(status);
}
