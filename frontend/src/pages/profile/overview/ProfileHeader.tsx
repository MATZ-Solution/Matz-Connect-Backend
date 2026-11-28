import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import MailOutlined from '@mui/icons-material/MailOutlined';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { EMPLOYEE_STATUS_LABELS, ROLE_LABELS, type ProfileDto } from '@matz/shared';
import type { ReactNode } from 'react';
import { primaryTint } from '../../../app/theme';
import { STATUS_TONES, StatusChip } from '../../../components/data/StatusChip';
import { UserAvatar } from '../../../components/data/UserAvatar';
import { formatCalendarDate } from '../../../utils/format/format';

/** One fact about the person, marked by a small icon so the row can be scanned. */
function Detail({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        minWidth: 0,
        color: 'text.secondary',
        '& svg': { fontSize: 18, color: 'primary.main', flexShrink: 0 },
      }}
    >
      {icon}
      <Typography variant="body2" component="span" sx={{ overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}

/** Who the overview is about, and what its figures are limited to. */
export function ProfileHeader({ profile }: { profile: ProfileDto }) {
  const { employee, teamScope, asOf } = profile;
  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: 'center',
          textAlign: { xs: 'center', sm: 'left' },
          gap: { xs: 1.5, sm: 2.5 },
          p: { xs: 2, sm: 3 },
        }}
      >
        <Box sx={{ p: '6px', display: 'flex' }}>
          <UserAvatar name={employee.name} size={68} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: { xs: 'center', sm: 'flex-start' },
              gap: 1.25,
            }}
          >
            <Typography variant="h2" sx={{ overflowWrap: 'anywhere' }}>
              {employee.name}
            </Typography>
            <StatusChip
              tone={STATUS_TONES.employee[employee.status]}
              label={EMPLOYEE_STATUS_LABELS[employee.status]}
            />
          </Box>
          <Box
            component="ul"
            sx={{
              listStyle: 'none',
              m: 0,
              mt: 1,
              p: 0,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: { xs: 'center', sm: 'flex-start' },
              columnGap: 3,
              rowGap: 0.75,
            }}
          >
            <Detail icon={<BadgeOutlined />}>{ROLE_LABELS[employee.role]}</Detail>
            <Detail icon={<GroupsOutlined />}>{employee.team?.name ?? 'No team'}</Detail>
            {employee.email && <Detail icon={<MailOutlined />}>{employee.email}</Detail>}
            <Detail icon={<CalendarTodayOutlined />}>
              Joined {formatCalendarDate(employee.joinedAt)}
            </Detail>
          </Box>
        </Box>
      </Box>
      {/* What the figures below cover, kept apart from who they are about. */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: { xs: 'center', sm: 'space-between' },
          gap: 1,
          px: { xs: 2, sm: 3 },
          py: 1.25,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: primaryTint(0.06),
          color: 'text.secondary',
        }}
      >
        {teamScope && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <InfoOutlined sx={{ fontSize: 18, color: 'primary.main' }} />
            <Typography variant="body2">
              You are seeing the work {employee.name} logged in {teamScope.name}.
            </Typography>
          </Box>
        )}
        <Typography variant="body2" sx={{ ml: { sm: 'auto' } }}>
          Figures as of {formatCalendarDate(asOf)}
        </Typography>
      </Box>
    </Paper>
  );
}
