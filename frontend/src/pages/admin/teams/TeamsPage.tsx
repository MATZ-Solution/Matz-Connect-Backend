import AddRounded from '@mui/icons-material/AddRounded';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  TEAM_STATUSES,
  TEAM_STATUS_LABELS,
  toOptions,
  type TeamDto,
  type TeamStatus,
} from '@matz/shared';
import { useState } from 'react';
import { DataTable, type Column } from '../../../components/data/DataTable';
import { FilterSelect, ListToolbar, SearchField } from '../../../components/data/ListToolbar';
import { RowActionsMenu } from '../../../components/data/RowActionsMenu';
import { STATUS_TONES, StatusChip } from '../../../components/data/StatusChip';
import { ConfirmDialog } from '../../../components/feedback/ConfirmDialog';
import { PageHeader } from '../../../components/layout/PageHeader';
import { useListParams } from '../../../hooks/useListParams';
import { useStatusChange } from '../useStatusChange';
import { TeamFormDialog } from './TeamFormDialog';
import { teamResource } from '../../../api/hooks/teams.api';

const FILTERS = ['status'] as const;
const STATUS_OPTIONS = toOptions(TEAM_STATUSES, TEAM_STATUS_LABELS);

const COLUMNS: Column<TeamDto>[] = [
  {
    id: 'name',
    header: 'Team',
    sortField: 'name',
    render: (team) => <Typography sx={{ fontWeight: 600 }}>{team.name}</Typography>,
  },
  { id: 'members', header: 'Members', align: 'right', render: (team) => team.memberCount },
  {
    id: 'status',
    header: 'Status',
    render: (team) => (
      <StatusChip tone={STATUS_TONES.team[team.status]} label={TEAM_STATUS_LABELS[team.status]} />
    ),
  },
];

/** Manage Teams (ADM09). */
export function TeamsPage() {
  const list = useListParams(FILTERS, { sort: 'name' });
  const teams = teamResource.useList(list.query);
  const update = teamResource.useUpdate();
  const [dialog, setDialog] = useState<{ team: TeamDto | null } | null>(null);
  const statusChange = useStatusChange<TeamDto>({
    update: (id, status) => update.mutateAsync({ id, changes: { status: status as TeamStatus } }),
    successMessage: (team, status) =>
      status === 'inactive' ? `${team.name} was deactivated.` : `${team.name} was reactivated.`,
  });
  const isFiltered = Boolean(list.q || list.filters.status);

  return (
    <>
      <PageHeader
        title="Teams"
        description="Teams group employees and projects. A team with active members can't be deactivated."
        action={
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setDialog({ team: null })}
          >
            Add team
          </Button>
        }
      />
      <Paper variant="outlined">
        <ListToolbar>
          <SearchField label="Search teams" value={list.q} onChange={list.setSearch} />
          <FilterSelect
            label="Status"
            value={list.filters.status}
            options={STATUS_OPTIONS}
            onChange={(value) => list.setFilter('status', value)}
          />
        </ListToolbar>
        <DataTable
          caption="Teams"
          columns={COLUMNS}
          rows={teams.data?.data}
          getRowId={(team) => team.id}
          isLoading={teams.isPending}
          isFetching={teams.isFetching}
          error={teams.error}
          onRetry={() => void teams.refetch()}
          emptyMessage={
            isFiltered
              ? 'No teams match these filters.'
              : 'No teams yet. Add the first team to start the roster.'
          }
          sort={list.sort}
          onSortChange={list.setSort}
          page={list.page}
          pageSize={list.pageSize}
          totalItems={teams.data?.meta.totalItems ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          rowActions={(team) => (
            <RowActionsMenu
              label={`Actions for ${team.name}`}
              actions={[
                {
                  label: 'Rename',
                  icon: <EditOutlined fontSize="small" />,
                  onClick: () => setDialog({ team }),
                },
                {
                  label: 'Deactivate',
                  icon: <BlockOutlined fontSize="small" />,
                  tone: 'danger',
                  hidden: team.status !== 'active',
                  onClick: () => statusChange.request(team, 'inactive'),
                },
                {
                  label: 'Reactivate',
                  icon: <RestartAltOutlined fontSize="small" />,
                  hidden: team.status === 'active',
                  onClick: () => statusChange.apply(team, 'active'),
                },
              ]}
            />
          )}
        />
      </Paper>

      {dialog && <TeamFormDialog team={dialog.team} onClose={() => setDialog(null)} />}
      <ConfirmDialog
        open={statusChange.pending !== null}
        title={`Deactivate ${statusChange.pending?.item.name ?? 'team'}?`}
        message="It will no longer be offered for employees or projects. Its history stays in reports, and you can reactivate it later."
        confirmLabel="Deactivate"
        tone="danger"
        isWorking={statusChange.isWorking}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.cancel}
      />
    </>
  );
}
