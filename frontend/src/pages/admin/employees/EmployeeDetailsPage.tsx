import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import WorkOutlineRounded from '@mui/icons-material/WorkOutlineRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { EMPLOYEE_STATUS_LABELS, ROLE_LABELS } from '@matz/shared';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router';
import {
  InfoSection,
  InfoTile,
  PersonalDetailsTiles,
  orMissing,
} from '../../../components/data/PersonalDetailsCard';
import { STATUS_TONES, StatusChip } from '../../../components/data/StatusChip';
import { UserAvatar } from '../../../components/data/UserAvatar';
import { ErrorState } from '../../../components/feedback/ErrorState';
import { PageHeader } from '../../../components/layout/PageHeader';
import { RouteTabs } from '../../../components/layout/RouteTabs';
import { useEmployee } from '../../../api/hooks/employees.api';
import { formatCalendarDate } from '../../../utils/format/format';
import { employeeTabs } from './employee-links';
import { EmployeeFormDialog } from './EmployeeFormDialog';

/**
 * DEC-086, DEC-089: everything about an employee for the Admin, to read without opening Edit: a
 * profile header, then their work and personal details as tiles.
 */
export function EmployeeDetailsPage() {
  const { employeeId = '' } = useParams();
  const employee = useEmployee(employeeId);
  const [editing, setEditing] = useState(false);

  if (employee.error) {
    return <ErrorState error={employee.error} onRetry={() => void employee.refetch()} />;
  }
  if (!employee.data) {
    return (
      <Box role="status" aria-label="Loading" sx={{ py: 8, display: 'grid', placeItems: 'center' }}>
        <CircularProgress aria-hidden />
      </Box>
    );
  }
  const person = employee.data;
  return (
    <>
      <PageHeader
        title={person.name}
        description="Their work and personal details. Only Admins see these."
        action={
          <Button component={RouterLink} to="/admin/employees" startIcon={<ArrowBackRounded />}>
            Employees
          </Button>
        }
      />
      <RouteTabs label={person.name} tabs={employeeTabs(employeeId)} active="details" />
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            flexWrap: 'wrap',
            pb: 3,
            mb: 3,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <UserAvatar name={person.name} size={64} />
          <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
            <Typography variant="h2" component="p" sx={{ overflowWrap: 'anywhere' }}>
              {person.name}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mt: 0.75 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {ROLE_LABELS[person.role]}
                {person.team ? ` · ${person.team.name}` : ''}
              </Typography>
              <StatusChip
                tone={STATUS_TONES.employee[person.status]}
                label={EMPLOYEE_STATUS_LABELS[person.status]}
              />
            </Box>
          </Box>
          <Button
            variant="contained"
            startIcon={<EditOutlined />}
            onClick={() => setEditing(true)}
            sx={{ flex: 'none' }}
          >
            Edit details
          </Button>
        </Box>

        <InfoSection title="Work">
          <InfoTile icon={<BadgeOutlined />} label="Employee ID">
            {orMissing(person.employeeCode)}
          </InfoTile>
          <InfoTile icon={<MailOutlineRounded />} label="Work email">
            <Link href={`mailto:${person.email}`} underline="hover">
              {person.email}
            </Link>
          </InfoTile>
          <InfoTile icon={<WorkOutlineRounded />} label="Role">
            {ROLE_LABELS[person.role]}
          </InfoTile>
          <InfoTile icon={<GroupsOutlined />} label="Team">
            {orMissing(person.team?.name)}
          </InfoTile>
          <InfoTile icon={<EventOutlined />} label="Joined">
            {formatCalendarDate(person.joinedAt)}
          </InfoTile>
        </InfoSection>
        <InfoSection title="Personal">
          <PersonalDetailsTiles details={person} showEmployeeId={false} />
        </InfoSection>
      </Paper>
      {editing && <EmployeeFormDialog employee={person} onClose={() => setEditing(false)} />}
    </>
  );
}
