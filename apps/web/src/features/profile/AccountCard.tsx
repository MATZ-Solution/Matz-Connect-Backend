import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { ROLE_LABELS } from '@matz/shared';
import { UserAvatar } from '../../components/data/UserAvatar';
import { useCurrentUser } from '../../core/auth/AuthProvider';

/** Who the signed-in person is: name and email up top, then team and role (EMP03). Read-only. */
export function AccountCard() {
  const user = useCurrentUser();
  const details: [string, string][] = [
    ['Team', user.team?.name ?? 'No team'],
    ['Role', ROLE_LABELS[user.role]],
  ];

  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Typography variant="h2" sx={{ mb: 2 }}>
        Account
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2.5, minWidth: 0 }}>
        <UserAvatar name={user.name} size={56} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h3" component="p" sx={{ overflowWrap: 'anywhere' }}>
            {user.name}
          </Typography>
          <Typography sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {user.email}
          </Typography>
        </Box>
      </Box>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: 'max-content 1fr',
          columnGap: 3,
          rowGap: 1.5,
        }}
      >
        {details.map(([label, value]) => (
          <Box key={label} sx={{ display: 'contents' }}>
            <Typography component="dt" sx={{ color: 'text.secondary' }}>
              {label}
            </Typography>
            <Typography component="dd" sx={{ m: 0, fontWeight: 600, overflowWrap: 'anywhere' }}>
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
      <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
        To change these details, ask an Admin.
      </Typography>
    </Paper>
  );
}
