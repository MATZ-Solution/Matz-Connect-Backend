import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { EMPLOYEE_STATUS_LABELS, ROLE_LABELS, type ProfileDto } from '@matz/shared';
import { STATUS_TONES, StatusChip } from '../../../components/data/StatusChip';
import { UserAvatar } from '../../../components/data/UserAvatar';
import { formatCalendarDate } from '../../../utils/format/format';

/** Who the overview is about, and what its figures are limited to. */
export function ProfileHeader({ profile }: { profile: ProfileDto }) {
  const { employee, teamScope, asOf } = profile;
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, minWidth: 0 }}>
        <UserAvatar name={employee.name} size={72} />
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Typography variant="h2" sx={{ overflowWrap: 'anywhere' }}>
              {employee.name}
            </Typography>
            <StatusChip
              tone={STATUS_TONES.employee[employee.status]}
              label={EMPLOYEE_STATUS_LABELS[employee.status]}
            />
          </Box>
          <Typography sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {[ROLE_LABELS[employee.role], employee.team?.name ?? 'No team', employee.email]
              .filter(Boolean)
              .join(' · ')}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Joined {formatCalendarDate(employee.joinedAt)} · Figures as of{' '}
            {formatCalendarDate(asOf)}
          </Typography>
        </Box>
      </Box>
      {teamScope && (
        <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
          You are seeing the work {employee.name} logged in {teamScope.name}.
        </Typography>
      )}
    </Paper>
  );
}
