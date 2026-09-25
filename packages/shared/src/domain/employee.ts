/** D13: Onboarding employees use the app exactly like Active ones. */
export const EMPLOYEE_STATUSES = ['onboarding', 'active', 'deactivated'] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export const EMPLOYEE_STATUS_LABELS: Readonly<Record<EmployeeStatus, string>> = {
  onboarding: 'Onboarding',
  active: 'Active',
  deactivated: 'Deactivated',
};

/** ADM05: an Admin sets a new employee's starting status to Onboarding or Active. */
export const INITIAL_EMPLOYEE_STATUSES = [
  'onboarding',
  'active',
] as const satisfies readonly EmployeeStatus[];

/** Employees who can sign in and count as a team's active members (D13, D21). */
export const CURRENT_EMPLOYEE_STATUSES = [
  'onboarding',
  'active',
] as const satisfies readonly EmployeeStatus[];

export function isCurrentEmployee(status: EmployeeStatus): boolean {
  return status !== 'deactivated';
}
