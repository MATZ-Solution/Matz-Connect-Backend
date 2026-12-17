import { PERMISSIONS, type Permission } from '@matz/shared';
import type { ComponentType } from 'react';
import { Outlet, type RouteObject } from 'react-router';
import { FullPageLoader } from '../components/feedback/FullPageLoader';
import { AppShell } from '../components/layout/AppShell';
import { PublicOnlyRoute, RequireAuth, RequirePermission } from '../context/guards';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { SetPasswordPage } from '../pages/auth/SetPasswordPage';
import { NotFoundPage, RouteErrorPage } from '../pages/errors/ErrorPages';
import { NewEntryPage } from '../pages/entries/NewEntryPage';
import { HomePage } from '../pages/home/HomePage';

/** A screen behind a permission check; the API enforces the same permission (Section 8). */
function guarded(permission: Permission, route: RouteObject): RouteObject {
  return { element: <RequirePermission permission={permission} />, children: [route] };
}

/**
 * A screen loaded on demand. Admin screens are split out so employees never download them;
 * New Log Entry is not, so it opens fast on a phone (NFR02).
 */
function onDemand(path: string, load: () => Promise<{ Component: ComponentType }>): RouteObject {
  return { path, lazy: load };
}

/** Section 4 site map. Shared by the browser router and the tests' memory router. */
export const appRoutes: RouteObject[] = [
  {
    element: <Outlet />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <FullPageLoader label="Loading" />,
    children: [
      {
        element: <PublicOnlyRoute />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/forgot-password', element: <ForgotPasswordPage /> },
        ],
      },
      { path: '/welcome', element: <SetPasswordPage purpose="invite" /> },
      { path: '/reset-password', element: <SetPasswordPage purpose="reset" /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: '/', element: <HomePage /> },
              guarded(PERMISSIONS.ENTRIES_LOG_OWN, {
                path: '/entries/new',
                element: <NewEntryPage />,
              }),
              guarded(
                PERMISSIONS.ENTRIES_VIEW_OWN,
                onDemand('/history', async () => ({
                  Component: (await import('../pages/entries/HistoryPage')).HistoryPage,
                })),
              ),
              onDemand('/profile', async () => ({
                Component: (await import('../pages/profile/ProfilePage')).ProfilePage,
              })),
              onDemand('/profile/details', async () => ({
                Component: (await import('../pages/profile/ProfilePage')).ProfilePage,
              })),
              onDemand('/profile/account', async () => ({
                Component: (await import('../pages/profile/ProfilePage')).ProfilePage,
              })),
              guarded(
                PERMISSIONS.TEAM_DASHBOARD_VIEW,
                onDemand('/team/dashboard', async () => ({
                  Component: (await import('../pages/reports/TeamDashboardPage')).TeamDashboardPage,
                })),
              ),
              guarded(
                PERMISSIONS.TEAM_ENTRIES_VIEW,
                onDemand('/team/members', async () => ({
                  Component: (await import('../pages/team/TeamMembersPage')).TeamMembersPage,
                })),
              ),
              guarded(
                PERMISSIONS.TEAM_ENTRIES_VIEW,
                onDemand('/team/members/:memberId', async () => ({
                  Component: (await import('../pages/team/MemberHistoryPage')).MemberHistoryPage,
                })),
              ),
              guarded(
                PERMISSIONS.TEAM_ENTRIES_VIEW,
                onDemand('/team/members/:memberId/overview', async () => ({
                  Component: (await import('../pages/team/MemberOverviewPage')).MemberOverviewPage,
                })),
              ),
              guarded(
                PERMISSIONS.COMPANY_DASHBOARD_VIEW,
                onDemand('/admin/dashboard', async () => ({
                  Component: (await import('../pages/reports/CompanyDashboardPage'))
                    .CompanyDashboardPage,
                })),
              ),
              guarded(
                PERMISSIONS.COMPANY_DASHBOARD_VIEW,
                onDemand('/admin/reports', async () => ({
                  Component: (await import('../pages/reports/ReportsPage')).ReportsPage,
                })),
              ),
              guarded(
                PERMISSIONS.EMPLOYEES_MANAGE,
                onDemand('/admin/employees/:employeeId/entries', async () => ({
                  Component: (await import('../pages/admin/employees/EmployeeEntriesPage'))
                    .EmployeeEntriesPage,
                })),
              ),
              guarded(
                PERMISSIONS.EMPLOYEES_MANAGE,
                onDemand('/admin/employees/:employeeId/details', async () => ({
                  Component: (await import('../pages/admin/employees/EmployeeDetailsPage'))
                    .EmployeeDetailsPage,
                })),
              ),
              guarded(
                PERMISSIONS.EMPLOYEES_MANAGE,
                onDemand('/admin/employees/:employeeId/overview', async () => ({
                  Component: (await import('../pages/admin/employees/EmployeeOverviewPage'))
                    .EmployeeOverviewPage,
                })),
              ),
              guarded(
                PERMISSIONS.AUDIT_LOG_VIEW,
                onDemand('/admin/audit-log', async () => ({
                  Component: (await import('../pages/admin/audit/AuditLogPage')).AuditLogPage,
                })),
              ),
              guarded(
                PERMISSIONS.EMPLOYEES_MANAGE,
                onDemand('/admin/employees', async () => ({
                  Component: (await import('../pages/admin/employees/EmployeesPage')).EmployeesPage,
                })),
              ),
              guarded(
                PERMISSIONS.TEAMS_MANAGE,
                onDemand('/admin/teams', async () => ({
                  Component: (await import('../pages/admin/teams/TeamsPage')).TeamsPage,
                })),
              ),
              guarded(
                PERMISSIONS.PROJECTS_MANAGE,
                onDemand('/admin/projects', async () => ({
                  Component: (await import('../pages/admin/projects/ProjectsPage')).ProjectsPage,
                })),
              ),
              guarded(
                PERMISSIONS.SKILLS_MANAGE,
                onDemand('/admin/skills', async () => ({
                  Component: (await import('../pages/admin/skills/SkillsPage')).SkillsPage,
                })),
              ),
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
