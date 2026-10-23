import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS, toOptions, type ProjectDto } from '@matz/shared';
import { useState } from 'react';
import { DataTable, type Column } from '../../../components/data/DataTable';
import { FilterSelect, ListToolbar, SearchField } from '../../../components/data/ListToolbar';
import { RowActionsMenu } from '../../../components/data/RowActionsMenu';
import { STATUS_TONES, StatusChip } from '../../../components/data/StatusChip';
import { PageHeader } from '../../../components/layout/PageHeader';
import { useListParams } from '../../../hooks/useListParams';
import { teamChoices } from '../teams/team-options';
import { useTeamOptions } from '../../../api/hooks/teams.api';
import { ProjectFormDialog } from './ProjectFormDialog';
import { projectResource } from '../../../api/hooks/projects.api';

const FILTERS = ['teamId', 'status'] as const;
const STATUS_OPTIONS = toOptions(PROJECT_STATUSES, PROJECT_STATUS_LABELS);

const COLUMNS: Column<ProjectDto>[] = [
  {
    id: 'name',
    header: 'Project',
    sortField: 'name',
    render: (project) => <Typography sx={{ fontWeight: 600 }}>{project.name}</Typography>,
  },
  { id: 'team', header: 'Team', render: (project) => project.team.name },
  {
    id: 'status',
    header: 'Status',
    render: (project) => (
      <StatusChip
        tone={STATUS_TONES.project[project.status]}
        label={PROJECT_STATUS_LABELS[project.status]}
      />
    ),
  },
];

/** Manage Projects (ADM10). */
export function ProjectsPage() {
  const list = useListParams(FILTERS, { sort: 'name' });
  const projects = projectResource.useList(list.query);
  const teams = useTeamOptions();
  const [dialog, setDialog] = useState<{ project: ProjectDto | null } | null>(null);
  const isFiltered = Boolean(list.q || list.filters.teamId || list.filters.status);

  return (
    <>
      <PageHeader
        title="Projects"
        description="New projects can be selected on the daily log straight away."
        action={
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setDialog({ project: null })}
          >
            Add project
          </Button>
        }
      />
      <Paper variant="outlined">
        <ListToolbar>
          <SearchField label="Search projects" value={list.q} onChange={list.setSearch} />
          <FilterSelect
            label="Team"
            value={list.filters.teamId}
            options={teamChoices(teams.data, null)}
            onChange={(value) => list.setFilter('teamId', value)}
          />
          <FilterSelect
            label="Status"
            value={list.filters.status}
            options={STATUS_OPTIONS}
            onChange={(value) => list.setFilter('status', value)}
          />
        </ListToolbar>
        <DataTable
          caption="Projects"
          columns={COLUMNS}
          rows={projects.data?.data}
          getRowId={(project) => project.id}
          isLoading={projects.isPending}
          isFetching={projects.isFetching}
          error={projects.error}
          onRetry={() => void projects.refetch()}
          emptyMessage={
            isFiltered
              ? 'No projects match these filters.'
              : 'No projects yet. Add a project so people can log time against it.'
          }
          sort={list.sort}
          onSortChange={list.setSort}
          page={list.page}
          pageSize={list.pageSize}
          totalItems={projects.data?.meta.totalItems ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          rowActions={(project) => (
            <RowActionsMenu
              label={`Actions for ${project.name}`}
              actions={[
                {
                  label: 'Edit',
                  icon: <EditOutlined fontSize="small" />,
                  onClick: () => setDialog({ project }),
                },
              ]}
            />
          )}
        />
      </Paper>

      {dialog && <ProjectFormDialog project={dialog.project} onClose={() => setDialog(null)} />}
    </>
  );
}
