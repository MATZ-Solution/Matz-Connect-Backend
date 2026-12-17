import AddRounded from '@mui/icons-material/AddRounded';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  EMPLOYEE_STATUSES,
  EMPLOYEE_STATUS_LABELS,
  ROLES,
  ROLE_LABELS,
  isCurrentEmployee,
  toOptions,
  type EmployeeDto,
  type EmployeeStatus,
} from '@matz/shared';
import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router';
import { DataTable, type Column } from '../../../components/data/DataTable';
import { FilterSelect, ListToolbar, SearchField } from '../../../components/data/ListToolbar';
import { RowActionsMenu } from '../../../components/data/RowActionsMenu';
import { STATUS_TONES, StatusChip } from '../../../components/data/StatusChip';
import { PersonCell } from '../../../components/data/UserAvatar';
import { ConfirmDialog } from '../../../components/feedback/ConfirmDialog';
import { useNotify } from '../../../components/feedback/Notifier';
import { PageHeader } from '../../../components/layout/PageHeader';
import { errorMessage } from '../../../api/api-error';
import { useCurrentUser } from '../../../context/AuthProvider';
import { formatCalendarDate } from '../../../utils/format/format';
import { useListParams } from '../../../hooks/useListParams';
import { teamChoices } from '../teams/team-options';
import { useTeamOptions } from '../../../api/hooks/teams.api';
import { useStatusChange } from '../useStatusChange';
import { employeeDetailsPath, employeeOverviewPath } from './employee-links';
import { primaryTint } from '../../../app/theme';
import { EmployeeFormDialog } from './EmployeeFormDialog';
import { SetPasswordDialog } from './SetPasswordDialog';
import { employeeResource, useSendPasswordLink } from '../../../api/hooks/employees.api';

const FILTERS = ['role', 'status', 'teamId'] as const;
const ROLE_OPTIONS = toOptions(ROLES, ROLE_LABELS);
const STATUS_OPTIONS = toOptions(EMPLOYEE_STATUSES, EMPLOYEE_STATUS_LABELS);

const COLUMNS: Column<EmployeeDto>[] = [
  {
    id: 'employeeCode',
    header: 'ID',
    hideBelow: 'sm',
    // DEC-089: a quiet tag, so the ID is easy to find without competing with the name.
    render: (employee) =>
      employee.employeeCode ? (
        <Box
          component="span"
          sx={{
            px: 1,
            py: 0.25,
            borderRadius: 1.5,
            bgcolor: primaryTint(0.08),
            color: 'primary.main',
            fontSize: '0.8125rem',
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: 0.3,
            whiteSpace: 'nowrap',
          }}
        >
          {employee.employeeCode}
        </Box>
      ) : (
        '—'
      ),
  },
  {
    id: 'name',
    header: 'Name and email',
    sortField: 'name',
    // On a phone the person gets the card's full width, so a long email is not broken mid-word.
    onPhone: 'block',
    render: (employee) => (
      <PersonCell name={employee.name}>
        {/* ADM04: selecting an employee opens their full entry history. */}
        {/* The email sits under the name, so the table fits the page without scrolling sideways. */}
        <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Link
            component={RouterLink}
            to={employeeEntriesPath(employee.id)}
            underline="hover"
            sx={{ fontWeight: 600, color: 'text.primary', '&:hover': { color: 'primary.main' } }}
          >
            {employee.name}
          </Link>
          <Typography
            variant="body2"
            component="span"
            sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
          >
            {employee.email}
          </Typography>
        </Box>
        {employee.invitationPending && isCurrentEmployee(employee.status) && (
          <Chip size="small" label="Invitation pending" color="secondary" variant="outlined" />
        )}
      </PersonCell>
    ),
  },
  {
    id: 'team',
    header: 'Team and role',
    onPhone: 'main',
    // The role sits under the team, so the table fits the page without scrolling sideways.
    render: (employee) => (
      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
        <Box component="span" sx={{ fontWeight: 500 }}>
          {employee.team?.name ?? 'No team'}
        </Box>
        <Typography variant="body2" component="span" sx={{ color: 'text.secondary' }}>
          {ROLE_LABELS[employee.role]}
        </Typography>
      </Box>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    render: (employee) => (
      <StatusChip
        tone={STATUS_TONES.employee[employee.status]}
        label={EMPLOYEE_STATUS_LABELS[employee.status]}
      />
    ),
  },
  {
    id: 'joinedAt',
    header: 'Joined',
    sortField: 'joinedAt',
    hideBelow: 'md',
    render: (employee) => formatCalendarDate(employee.joinedAt),
  },
];

export const employeeEntriesPath = (id: string) => `/admin/employees/${id}/entries`;

/** Manage Employees (ADM04–ADM08). */
export function EmployeesPage() {
  const currentUser = useCurrentUser();
  const notify = useNotify();
  const navigate = useNavigate();
  const list = useListParams(FILTERS, { sort: 'name' });
  const employees = employeeResource.useList(list.query);
  const teams = useTeamOptions();
  const update = employeeResource.useUpdate();
  const sendLink = useSendPasswordLink();
  const [dialog, setDialog] = useState<{ employee: EmployeeDto | null } | null>(null);
  const [settingPassword, setSettingPassword] = useState<EmployeeDto | null>(null);
  const statusChange = useStatusChange<EmployeeDto>({
    update: (id, status) =>
      update.mutateAsync({ id, changes: { status: status as EmployeeStatus } }),
    successMessage: (employee, status) =>
      status === 'deactivated'
        ? `${employee.name} was deactivated and signed out.`
        : `${employee.name} was reactivated.`,
  });
  const isFiltered = Boolean(
    list.q || list.filters.role || list.filters.status || list.filters.teamId,
  );

  const sendPasswordLink = (employee: EmployeeDto) => {
    sendLink.mutate(employee.id, {
      onSuccess: ({ purpose, emailSent }) => {
        if (!emailSent)
          notify('The email could not be sent. Please try again in a moment.', 'error');
        else if (purpose === 'invite') notify(`A new invitation was sent to ${employee.email}.`);
        else notify(`A password reset link was sent to ${employee.email}. It expires in 1 hour.`);
      },
      onError: (error) => notify(errorMessage(error), 'error'),
    });
  };

  return (
    <>
      <PageHeader
        title="Employees"
        description="Add people, set their team and role, and manage their access."
        action={
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setDialog({ employee: null })}
          >
            Add employee
          </Button>
        }
      />
      <Paper variant="outlined">
        <ListToolbar>
          <SearchField label="Search name or email" value={list.q} onChange={list.setSearch} />
          <FilterSelect
            label="Team"
            value={list.filters.teamId}
            options={teamChoices(teams.data, null)}
            onChange={(value) => list.setFilter('teamId', value)}
          />
          <FilterSelect
            label="Role"
            value={list.filters.role}
            options={ROLE_OPTIONS}
            onChange={(value) => list.setFilter('role', value)}
          />
          <FilterSelect
            label="Status"
            value={list.filters.status}
            options={STATUS_OPTIONS}
            onChange={(value) => list.setFilter('status', value)}
          />
        </ListToolbar>
        <DataTable
          caption="Employees"
          columns={COLUMNS}
          rows={employees.data?.data}
          getRowId={(employee) => employee.id}
          isLoading={employees.isPending}
          isFetching={employees.isFetching}
          error={employees.error}
          onRetry={() => void employees.refetch()}
          emptyMessage={
            isFiltered
              ? 'No employees match these filters.'
              : 'No employees yet. Add someone to invite them.'
          }
          sort={list.sort}
          onSortChange={list.setSort}
          page={list.page}
          pageSize={list.pageSize}
          totalItems={employees.data?.meta.totalItems ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          rowActions={(employee) => {
            const current = isCurrentEmployee(employee.status);
            return (
              <RowActionsMenu
                label={`Actions for ${employee.name}`}
                actions={[
                  {
                    label: 'View details',
                    icon: <BadgeOutlined fontSize="small" />,
                    onClick: () => void navigate(employeeDetailsPath(employee.id)),
                  },
                  {
                    label: 'View overview',
                    icon: <InsightsOutlined fontSize="small" />,
                    onClick: () => void navigate(employeeOverviewPath(employee.id)),
                  },
                  {
                    label: 'View entries',
                    icon: <HistoryRounded fontSize="small" />,
                    onClick: () => void navigate(employeeEntriesPath(employee.id)),
                  },
                  {
                    label: 'Edit',
                    icon: <EditOutlined fontSize="small" />,
                    onClick: () => setDialog({ employee }),
                  },
                  {
                    label: employee.invitationPending
                      ? 'Resend invitation'
                      : 'Send password reset link',
                    icon: <MailOutlineRounded fontSize="small" />,
                    hidden: !current,
                    onClick: () => sendPasswordLink(employee),
                  },
                  {
                    // DEC-082: for when an emailed link will not do.
                    label: 'Set new password',
                    icon: <KeyOutlined fontSize="small" />,
                    hidden: !current,
                    onClick: () => setSettingPassword(employee),
                  },
                  {
                    label: 'Deactivate',
                    icon: <BlockOutlined fontSize="small" />,
                    tone: 'danger',
                    // D21: Admins cannot deactivate their own account.
                    hidden: !current || employee.id === currentUser.id,
                    onClick: () => statusChange.request(employee, 'deactivated'),
                  },
                  {
                    label: 'Reactivate',
                    icon: <RestartAltOutlined fontSize="small" />,
                    hidden: current,
                    onClick: () => statusChange.apply(employee, 'active'),
                  },
                ]}
              />
            );
          }}
        />
      </Paper>

      {dialog && <EmployeeFormDialog employee={dialog.employee} onClose={() => setDialog(null)} />}
      {settingPassword && (
        <SetPasswordDialog employee={settingPassword} onClose={() => setSettingPassword(null)} />
      )}
      <ConfirmDialog
        open={statusChange.pending !== null}
        title={`Deactivate ${statusChange.pending?.item.name ?? 'employee'}?`}
        message="They will be signed out at once and won't be able to sign in. Their logged time stays in reports, and you can reactivate them later."
        confirmLabel="Deactivate"
        tone="danger"
        isWorking={statusChange.isWorking}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.cancel}
      />
    </>
  );
}
