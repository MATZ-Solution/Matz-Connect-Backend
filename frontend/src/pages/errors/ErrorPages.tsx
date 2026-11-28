import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useEffect, type ReactNode } from 'react';
import { Link as RouterLink, useRouteError } from 'react-router';
import { isScriptLoadError, reloadForNewRelease } from '../../app/stale-release';
import { usePageTitle } from '../../hooks/usePageTitle';

function ErrorPage({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action: ReactNode;
}) {
  usePageTitle(title);
  return (
    <Box sx={{ py: 10, px: 2, textAlign: 'center', maxWidth: 480, mx: 'auto' }}>
      <Typography variant="h1">{title}</Typography>
      <Typography sx={{ mt: 1.5, mb: 3, color: 'text.secondary' }}>{message}</Typography>
      {action}
    </Box>
  );
}

const homeButton = (
  <Button component={RouterLink} to="/" variant="contained">
    Go to Today
  </Button>
);

export function NotFoundPage() {
  return (
    <ErrorPage
      title="Page not found"
      message="This page doesn't exist or has moved."
      action={homeButton}
    />
  );
}

/** ERR06, shown when a role opens a screen it cannot use. */
export function ForbiddenPage() {
  return (
    <ErrorPage title="No access" message="You don't have access to this." action={homeButton} />
  );
}

/** Last-resort screen for an unexpected error while rendering a page. */
export function RouteErrorPage() {
  // DEC-044: if the page's script is gone because a new version was released, reload to get it.
  const stale = isScriptLoadError(useRouteError());
  useEffect(() => {
    if (stale) reloadForNewRelease();
  }, [stale]);

  return (
    <ErrorPage
      title="Something went wrong"
      message="The page could not be shown. Reloading usually fixes this."
      action={
        <Button variant="contained" onClick={() => window.location.reload()}>
          Reload
        </Button>
      }
    />
  );
}
