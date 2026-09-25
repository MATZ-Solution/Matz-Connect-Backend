import { PERMISSIONS, type Permission } from '@matz/shared';
import type { ComponentType } from 'react';
import { Outlet, type RouteObject } from 'react-router';
import { FullPageLoader } from '../components/feedback/FullPageLoader';
import { AppShell } from '../components/layout/AppShell';
import { PublicOnlyRoute, RequireAuth, RequirePermission } from '../core/auth/guards';
import { ForgotPasswordPage } from '../features/auth/ForgotPasswordPage';
import { LoginPage } from '../features/auth/LoginPage';
import { SetPasswordPage } from '../features/auth/SetPasswordPage';
import { NotFoundPage, RouteErrorPage } from '../features/errors/ErrorPages';
import { HomePage } from '../features/home/HomePage';

/** Admin screens load on demand, so employees never download them. */
function adminRoute(
  permission: Permission,
  path: string,
  load: () => Promise<{ Component: ComponentType }>,
): RouteObject {
  return {
    element: <RequirePermission permission={permission} />,
    children: [{ path, lazy: load }],
  };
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
              adminRoute(PERMISSIONS.EMPLOYEES_MANAGE, '/admin/employees', async () => ({
                Component: (await import('../features/admin/employees/EmployeesPage'))
                  .EmployeesPage,
              })),
              adminRoute(PERMISSIONS.TEAMS_MANAGE, '/admin/teams', async () => ({
                Component: (await import('../features/admin/teams/TeamsPage')).TeamsPage,
              })),
              adminRoute(PERMISSIONS.PROJECTS_MANAGE, '/admin/projects', async () => ({
                Component: (await import('../features/admin/projects/ProjectsPage')).ProjectsPage,
              })),
              adminRoute(PERMISSIONS.SKILLS_MANAGE, '/admin/skills', async () => ({
                Component: (await import('../features/admin/skills/SkillsPage')).SkillsPage,
              })),
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
