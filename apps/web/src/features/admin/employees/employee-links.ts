import type { RouteTab } from '../../../components/layout/RouteTabs';

export const employeeOverviewPath = (id: string) => `/admin/employees/${id}/overview`;
const employeeHistoryPath = (id: string) => `/admin/employees/${id}/entries`;

/** An employee's two views for an Admin: their overview (ADM16) and what they logged (ADM04). */
export function employeeTabs(employeeId: string): RouteTab[] {
  return [
    { value: 'overview', label: 'Overview', to: employeeOverviewPath(employeeId) },
    { value: 'history', label: 'History', to: employeeHistoryPath(employeeId) },
  ];
}
