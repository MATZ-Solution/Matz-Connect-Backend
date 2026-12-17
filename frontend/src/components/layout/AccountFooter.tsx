import LogoutRounded from '@mui/icons-material/LogoutRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { ROLE_LABELS } from '@matz/shared';
import { Link as RouterLink, useNavigate } from 'react-router';
import { useAuth, useCurrentUser } from '../../context/AuthProvider';
import { UserAvatar } from '../data/UserAvatar';
import { useNotify } from '../feedback/Notifier';
import { ColorModeButton } from './ColorModeButton';

/**
 * Who is signed in, with the theme switch and Sign out (EMP16), at the foot of the sidebar.
 * The avatar and name open My profile, as an account chip does in most apps.
 */
export function AccountFooter({ onNavigate }: { onNavigate?: () => void }) {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const notify = useNotify();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      notify('You were signed out on this device, but the server could not be reached.', 'warning');
    }
    void navigate('/login', { replace: true });
  };

  const roleLine = `${ROLE_LABELS[user.role]}${user.team ? ` · ${user.team.name}` : ''}`;

  return (
    <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
      {/* Two full-size icon buttons leave little room for the name in a 240px sidebar, so a
          longer name (e.g. "Talha Sheikh") can still run out of space — the tooltip keeps it
          readable in full rather than silently losing the end to an ellipsis. */}
      <Tooltip title={`${user.name} · ${roleLine} — open My profile`}>
        <ButtonBase
          component={RouterLink}
          to="/profile"
          onClick={onNavigate}
          aria-label={`My profile: ${user.name}, ${roleLine}`}
          sx={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: 1,
            p: 0.5,
            m: -0.5,
            borderRadius: 2,
            textAlign: 'left',
            '&:hover': { bgcolor: 'action.hover' },
            '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main' },
          }}
        >
          <UserAvatar name={user.name} />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="subtitle1" noWrap sx={{ fontWeight: 600 }}>
              {user.name}
            </Typography>
            <Typography variant="body2" noWrap sx={{ display: 'block', color: 'text.secondary' }}>
              {roleLine}
            </Typography>
          </Box>
        </ButtonBase>
      </Tooltip>
      <ColorModeButton />
      <Tooltip title="Sign out">
        {/* Default (not small) size, so the tap target reaches 44px on phones — this sits in
            the sidebar drawer there too, and Sign out must stay reachable everywhere (EMP16). */}
        <IconButton aria-label="Sign out" onClick={() => void handleSignOut()}>
          <LogoutRounded fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
