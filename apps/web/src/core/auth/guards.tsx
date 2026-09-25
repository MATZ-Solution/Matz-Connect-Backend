import type { Permission } from '@matz/shared';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { FullPageLoader } from '../../components/feedback/FullPageLoader';
import { ForbiddenPage } from '../../features/errors/ErrorPages';
import { safeRedirectPath } from '../navigation/safe-redirect';
import { useAuth } from './AuthProvider';

/** Signed-out visitors go to the login screen, then come back here after signing in (ERR05). */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <FullPageLoader label="Loading your workspace" />;
  if (status === 'signedOut') {
    const next = `${location.pathname}${location.search}`;
    const search = next === '/' ? '' : `?next=${encodeURIComponent(next)}`;
    return <Navigate to={`/login${search}`} replace />;
  }
  return <Outlet />;
}

/** Hides a screen from roles without the permission; the API refuses them regardless. */
export function RequirePermission({ permission }: { permission: Permission }) {
  const { can } = useAuth();
  return can(permission) ? <Outlet /> : <ForbiddenPage />;
}

/** Sign-in screens send an already signed-in user on to where they were going. */
export function PublicOnlyRoute() {
  const { status } = useAuth();
  const [searchParams] = useSearchParams();

  if (status === 'checking') return <FullPageLoader label="Loading" />;
  if (status === 'signedIn') {
    // The loader stays up while the destination (possibly loaded on demand) is fetched.
    return (
      <>
        <FullPageLoader label="Opening your workspace" />
        <Navigate to={safeRedirectPath(searchParams.get('next'))} replace />
      </>
    );
  }
  return <Outlet />;
}
