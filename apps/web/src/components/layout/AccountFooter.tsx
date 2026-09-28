import LogoutRounded from '@mui/icons-material/LogoutRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { ROLE_LABELS } from '@matz/shared';
import { useNavigate } from 'react-router';
import { useAuth, useCurrentUser } from '../../core/auth/AuthProvider';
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

  return (
    <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.25 }}>
      <UserAvatar name={user.name} />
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
        {/* Default (not small) size, so the tap target reaches 44px on phones — this sits in
            the sidebar drawer there too, and Sign out must stay reachable everywhere (EMP16). */}
        <IconButton aria-label="Sign out" onClick={() => void handleSignOut()}>
          <LogoutRounded fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
