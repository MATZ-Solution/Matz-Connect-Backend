import AddRounded from '@mui/icons-material/AddRounded';
import MenuRounded from '@mui/icons-material/MenuRounded';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import Fab from '@mui/material/Fab';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Toolbar from '@mui/material/Toolbar';
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { visibleNavigation } from '../../app/navigation';
import { useCurrentUser } from '../../context/AuthProvider';
import { COMPANY_NAME } from '../../utils/branding';
import { AccountFooter } from './AccountFooter';
import { AmbientGlow } from './AmbientGlow';
import { BrandMark } from './BrandMark';
import { InstallAppButton } from './InstallAppButton';
import { SidebarNav } from './SidebarNav';
import { useInstallApp } from './useInstallApp';

const SIDEBAR_WIDTH = 264;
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

/** Signed-in layout: sidebar on wide screens, a menu button on phones (UI01, UI02). */
export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isNavigating = useNavigation().state !== 'idle';
  const user = useCurrentUser();
  const { pathname } = useLocation();
  const installApp = useInstallApp();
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
          <Box sx={{ ml: 'auto' }}>
            <InstallAppButton kind={installApp.kind} onInstall={installApp.install} />
          </Box>
        </Toolbar>
      </AppBar>

      <Box component="aside" sx={{ width: { md: SIDEBAR_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH },
          }}
        >
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, boxSizing: 'border-box' },
          }}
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
          pt: { xs: 10, md: 4 },
          // Room below the content for the phone's New entry button.
          pb: { xs: showNewEntryButton ? 12 : 6, md: 6 },
          outline: 'none',
        }}
      >
        <Box sx={{ maxWidth: 1200, mx: 'auto' }}>
          {/* DEC-033: on wide screens, where there is no top bar, the button sits top right. */}
          {installApp.kind && (
            <Box sx={{ display: { xs: 'none', md: 'flex' }, justifyContent: 'flex-end', mb: 1 }}>
              <InstallAppButton kind={installApp.kind} onInstall={installApp.install} />
            </Box>
          )}
          <Outlet />
        </Box>
      </Box>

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
