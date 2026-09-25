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
import { NewEntryPage } from '../features/entries/NewEntryPage';
import { HomePage } from '../features/home/HomePage';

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
                  Component: (await import('../features/entries/HistoryPage')).HistoryPage,
                })),
              ),
              onDemand('/profile', async () => ({
                Component: (await import('../features/profile/ProfilePage')).ProfilePage,
              })),
              guarded(
                PERMISSIONS.EMPLOYEES_MANAGE,
                onDemand('/admin/employees', async () => ({
                  Component: (await import('../features/admin/employees/EmployeesPage'))
                    .EmployeesPage,
                })),
              ),
              guarded(
                PERMISSIONS.TEAMS_MANAGE,
                onDemand('/admin/teams', async () => ({
                  Component: (await import('../features/admin/teams/TeamsPage')).TeamsPage,
                })),
              ),
              guarded(
                PERMISSIONS.PROJECTS_MANAGE,
                onDemand('/admin/projects', async () => ({
                  Component: (await import('../features/admin/projects/ProjectsPage')).ProjectsPage,
                })),
              ),
              guarded(
                PERMISSIONS.SKILLS_MANAGE,
                onDemand('/admin/skills', async () => ({
                  Component: (await import('../features/admin/skills/SkillsPage')).SkillsPage,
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
