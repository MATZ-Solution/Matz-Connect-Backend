import AddRounded from '@mui/icons-material/AddRounded';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import MenuRounded from '@mui/icons-material/MenuRounded';
import SettingsBrightnessOutlined from '@mui/icons-material/SettingsBrightnessOutlined';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import Fab from '@mui/material/Fab';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import LinearProgress from '@mui/material/LinearProgress';
import ListSubheader from '@mui/material/ListSubheader';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useColorScheme } from '@mui/material/styles';
import { ROLE_LABELS } from '@matz/shared';
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useNavigation } from 'react-router';
import { visibleNavigation } from '../../app/navigation';
import { useAuth, useCurrentUser } from '../../core/auth/AuthProvider';
import { COMPANY_NAME } from '../../core/branding';
import { useNotify } from '../feedback/Notifier';
import { BrandMark } from './BrandMark';

const SIDEBAR_WIDTH = 240;
const MAIN_CONTENT_ID = 'main-content';
const NEW_ENTRY_PATH = '/entries/new';

const COLOR_MODES = [
  { mode: 'light', label: 'Light theme', icon: <LightModeOutlined fontSize="small" /> },
  { mode: 'dark', label: 'Dark theme', icon: <DarkModeOutlined fontSize="small" /> },
  {
    mode: 'system',
    label: 'Theme follows your device',
    icon: <SettingsBrightnessOutlined fontSize="small" />,
  },
] as const;

function ColorModeButton() {
  const { mode, setMode } = useColorScheme();
  const index = Math.max(
    0,
    COLOR_MODES.findIndex((option) => option.mode === (mode ?? 'system')),
  );
  const current = COLOR_MODES[index] ?? COLOR_MODES[2];
  const next = COLOR_MODES[(index + 1) % COLOR_MODES.length] ?? COLOR_MODES[0];
  return (
    <Tooltip title={`${current.label}. Switch to ${next.label.toLowerCase()}.`}>
      <IconButton
        aria-label={`${current.label}. Switch theme`}
        onClick={() => setMode(next.mode)}
        size="small"
      >
        {current.icon}
      </IconButton>
    </Tooltip>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const notify = useNotify();
  const sections = visibleNavigation(user.permissions);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      notify('You were signed out on this device, but the server could not be reached.', 'warning');
    }
    void navigate('/login', { replace: true });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ px: 2.5, py: 2.5 }}>
        <BrandMark subtitle={COMPANY_NAME} />
      </Box>
      <Box component="nav" aria-label="Main" sx={{ flex: 1, overflowY: 'auto', px: 1.5 }}>
        {sections.map((section) => (
          <List
            key={section.title ?? 'main'}
            dense
            subheader={
              section.title ? (
                <ListSubheader
                  disableSticky
                  sx={{ bgcolor: 'transparent', lineHeight: '32px', mt: 1 }}
                >
                  {section.title}
                </ListSubheader>
              ) : undefined
            }
          >
            {section.items.map((item) => (
              // Each link sits in its own list item, so screen readers announce a proper list.
              <ListItem key={item.path} disablePadding>
                <ListItemButton
                  component={NavLink}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={onNavigate}
                  sx={{
                    borderRadius: 1,
                    mb: 0.25,
                    '&.active': {
                      bgcolor: 'action.selected',
                      color: 'primary.main',
                      '& .MuiListItemIcon-root': { color: 'primary.main' },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 36 }}>
                    <item.icon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    slotProps={{ primary: { sx: { fontWeight: 600 } } }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        ))}
      </Box>
      <Divider />
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: 14 }} aria-hidden>
          {initials(user.name)}
        </Avatar>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" noWrap>
            {user.name}
          </Typography>
          <Typography variant="caption" noWrap sx={{ display: 'block', color: 'text.secondary' }}>
            {ROLE_LABELS[user.role]}
            {user.team ? ` · ${user.team.name}` : ''}
          </Typography>
        </Box>
        <ColorModeButton />
        <Tooltip title="Sign out">
          <IconButton aria-label="Sign out" onClick={() => void handleSignOut()} size="small">
            <LogoutRounded fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}

/** Signed-in layout: sidebar on wide screens, a menu button on phones (UI01, UI02). */
export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isNavigating = useNavigation().state !== 'idle';
  const user = useCurrentUser();
  const { pathname } = useLocation();
  // Logging time is what the app is used for most, so phones keep a button for it in reach.
  const showNewEntryButton =
    pathname !== NEW_ENTRY_PATH &&
    visibleNavigation(user.permissions).some((section) =>
      section.items.some((item) => item.path === NEW_ENTRY_PATH),
    );

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh', bgcolor: 'background.default' }}>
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
