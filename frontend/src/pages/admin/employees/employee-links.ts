import type { RouteTab } from '../../../components/layout/RouteTabs';

export const employeeOverviewPath = (id: string) => `/admin/employees/${id}/overview`;
const employeeHistoryPath = (id: string) => `/admin/employees/${id}/entries`;
export const employeeDetailsPath = (id: string) => `/admin/employees/${id}/details`;

/**
 * An employee's views for an Admin: their overview (ADM16), what they logged (ADM04) and their
 * personal details (DEC-086).
 */
export function employeeTabs(employeeId: string): RouteTab[] {
  return [
    { value: 'overview', label: 'Overview', to: employeeOverviewPath(employeeId) },
    { value: 'history', label: 'History', to: employeeHistoryPath(employeeId) },
    { value: 'details', label: 'Details', to: employeeDetailsPath(employeeId) },
  ];
}
