import LogoutRounded from '@mui/icons-material/LogoutRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { ROLE_LABELS } from '@matz/shared';
import { useNavigate } from 'react-router';
import { useAuth, useCurrentUser } from '../../context/AuthProvider';
import { UserAvatar } from '../data/UserAvatar';
import { useNotify } from '../feedback/Notifier';
import { ColorModeButton } from './ColorModeButton';

/** Who is signed in, with the theme switch and Sign out (EMP16), at the foot of the sidebar. */
export function AccountFooter() {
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
      <UserAvatar name={user.name} />
      {/* Two full-size icon buttons leave little room for the name in a 240px sidebar, so a
          longer name (e.g. "Talha Sheikh") can still run out of space — the tooltip keeps it
          readable in full rather than silently losing the end to an ellipsis. */}
      <Tooltip title={`${user.name} · ${roleLine}`}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle1" noWrap sx={{ fontWeight: 600 }}>
            {user.name}
          </Typography>
          <Typography variant="body2" noWrap sx={{ display: 'block', color: 'text.secondary' }}>
            {roleLine}
          </Typography>
        </Box>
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
