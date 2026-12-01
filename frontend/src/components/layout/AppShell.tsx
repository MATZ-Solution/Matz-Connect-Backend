import AddRounded from '@mui/icons-material/AddRounded';
import MenuRounded from '@mui/icons-material/MenuRounded';
import { PERMISSIONS } from '@matz/shared';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import Fab from '@mui/material/Fab';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import SwipeableDrawer from '@mui/material/SwipeableDrawer';
import Toolbar from '@mui/material/Toolbar';
import type { Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { visibleNavigation } from '../../app/navigation';
import { paperTint, primaryTint, secondaryTint } from '../../app/theme';
import { useCurrentUser } from '../../context/AuthProvider';
import { NewEntryNotifications } from '../notifications/NewEntryNotifications';
import { usePhoneAlertsUpkeep } from '../notifications/usePhoneAlerts';
import { COMPANY_NAME } from '../../utils/branding';
import { AccountFooter } from './AccountFooter';
import { AmbientGlow } from './AmbientGlow';
import { BrandMark } from './BrandMark';
import { GetAppButton } from './GetAppButton';
import { SidebarNav } from './SidebarNav';
import { useInstallApp } from './useInstallApp';
import { useSwipeRight } from './useSwipeRight';

const SIDEBAR_WIDTH = 264;
/** A computer has the room for a slightly wider sidebar (DEC-056). */
const DESKTOP_SIDEBAR_WIDTH = 284;
/** And pages are drawn slightly larger on a wide window (DEC-056). */
const DESKTOP_PAGE_SCALE = 1.07;
/** A faint glow in two opposite corners of the sidebar. */
const cornerGlow = (top: number, bottom: number) =>
  `radial-gradient(130% 45% at 0% 0%, ${primaryTint(top)}, transparent 70%), radial-gradient(120% 40% at 100% 100%, ${secondaryTint(bottom)}, transparent 70%)`;

/** The sidebar in both schemes: slightly see-through and blurred, with the glow (DEC-065). */
const sidebarGlass = (theme: Theme) => ({
  backgroundColor: paperTint(0.65),
  backgroundImage: cornerGlow(0.1, 0.1),
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
  ...theme.applyStyles('dark', {
    backgroundColor: paperTint(0.55),
    backgroundImage: cornerGlow(0.13, 0.07),
  }),
});
const MAIN_CONTENT_ID = 'main-content';
const NEW_ENTRY_PATH = '/entries/new';

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const user = useCurrentUser();
  const sections = visibleNavigation(user.permissions);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ px: 2.5, py: 2.5 }}>
        <BrandMark subtitle={COMPANY_NAME} />
      </Box>
      <SidebarNav sections={sections} onNavigate={onNavigate} />
      <Divider />
      <AccountFooter />
    </Box>
  );
}

/** Signed-in layout: sidebar on wide screens; on phones a menu button or a swipe (UI01, UI02). */
export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isNavigating = useNavigation().state !== 'idle';
  const user = useCurrentUser();
  const { pathname } = useLocation();
  const installApp = useInstallApp();
  usePhoneAlertsUpkeep();
  // Nothing left to offer in the installed app, or once this browser has it (DEC-075).
  const appInHand = installApp.standalone || installApp.obtained;
  const isPhone = useMediaQuery((theme: Theme) => theme.breakpoints.down('md'));
  useSwipeRight(() => setMobileOpen(true), isPhone && !mobileOpen);
  // DEC-069, DEC-072: pop-ups and the bell, for those who may see colleagues' entries.
  const notified = user.permissions.includes(PERMISSIONS.TEAM_ENTRIES_VIEW);
  // Logging time is what the app is used for most, so phones keep a button for it in reach.
  const showNewEntryButton =
    pathname !== NEW_ENTRY_PATH &&
    visibleNavigation(user.permissions).some((section) =>
      section.items.some((item) => item.path === NEW_ENTRY_PATH),
    );

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh', bgcolor: 'background.default' }}>
      <AmbientGlow />
      {isNavigating && (
        <LinearProgress
          aria-label="Loading page"
          sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 'tooltip' }}
        />
      )}
      <Box
        component="a"
        href={`#${MAIN_CONTENT_ID}`}
        sx={{
          position: 'absolute',
          left: 8,
          top: -48,
          zIndex: 'tooltip',
          px: 2,
          py: 1,
          bgcolor: 'background.paper',
          borderRadius: 1,
          '&:focus': { top: 8 },
        }}
      >
        Skip to main content
      </Box>

      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{ display: { md: 'none' }, borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar>
          <IconButton
            edge="start"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            sx={{ mr: 1 }}
          >
            <MenuRounded />
          </IconButton>
          <BrandMark />
          {!installApp.standalone && (
            <Box sx={{ ml: 'auto' }}>
              <GetAppButton app={installApp} placement="bar" tight={notified} />
            </Box>
          )}
          {/* Room for the bell, which floats over this corner. */}
          {notified && (
            <Box sx={{ width: 44, flexShrink: 0, ml: installApp.standalone ? 'auto' : 0 }} />
          )}
        </Toolbar>
      </AppBar>

      {/* After the skip link and the top bar, so the keyboard reaches the bell in that order. */}
      {notified && <NewEntryNotifications />}

      <Box component="aside" sx={{ width: { md: DESKTOP_SIDEBAR_WIDTH }, flexShrink: { md: 0 } }}>
        {/* Swiping it back closes it. Opening by swipe is useSwipeRight's, from anywhere. */}
        <SwipeableDrawer
          open={mobileOpen}
          onOpen={() => setMobileOpen(true)}
          onClose={() => setMobileOpen(false)}
          disableSwipeToOpen
          // Not built until it is opened: otherwise a second, hidden sidebar sits in the page.
          ModalProps={{ keepMounted: false }}
          sx={(theme) => ({
            display: { xs: 'block', md: 'none' },
            // Solid in the light scheme: a phone darkens the page behind, and that showing through
            // turned the panel grey (DEC-065).
            '& .MuiDrawer-paper': {
              width: SIDEBAR_WIDTH,
              ...sidebarGlass(theme),
              backgroundColor: paperTint(1),
            },
          })}
        >
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SwipeableDrawer>
        <Drawer
          variant="permanent"
          open
          sx={(theme) => ({
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              width: DESKTOP_SIDEBAR_WIDTH,
              boxSizing: 'border-box',
              ...sidebarGlass(theme),
            },
          })}
        >
          <SidebarContent />
        </Drawer>
      </Box>

      <Box
        component="main"
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        sx={{
          flex: 1,
          minWidth: 0,
          px: { xs: 2, sm: 3, lg: 4 },
          // With the bell in the top right corner, a computer page starts below it.
          pt: { xs: 10, md: notified ? 8 : 4 },
          // Room below the content for the button that floats over it: New entry on a phone,
          // Get the app on a computer.
          pb: { xs: showNewEntryButton ? 12 : 6, md: appInHand ? 6 : 14 },
          outline: 'none',
        }}
      >
        <Box sx={{ maxWidth: 1200, mx: 'auto', zoom: { lg: DESKTOP_PAGE_SCALE } }}>
          <Outlet />
        </Box>
      </Box>

      {/* DEC-036: on a computer, a round glowing button in the bottom right corner. */}
      {!installApp.standalone && <GetAppButton app={installApp} placement="floating" />}

      {showNewEntryButton && (
        <Fab
          variant="extended"
          color="primary"
          component={NavLink}
          to={NEW_ENTRY_PATH}
          sx={{
            display: { md: 'none' },
            position: 'fixed',
            right: 16,
            bottom: 'calc(16px + env(safe-area-inset-bottom))',
            gap: 1,
          }}
        >
          <AddRounded />
          New entry
        </Fab>
      )}
    </Box>
  );
}
