import AddRounded from '@mui/icons-material/AddRounded';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  SKILL_STATUSES,
  SKILL_STATUS_LABELS,
  toOptions,
  type SkillDto,
  type SkillStatus,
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
import { SkillFormDialog } from './SkillFormDialog';
import { skillResource } from '../../../api/hooks/skills.api';

const FILTERS = ['status'] as const;
const STATUS_OPTIONS = toOptions(SKILL_STATUSES, SKILL_STATUS_LABELS);

const COLUMNS: Column<SkillDto>[] = [
  {
    id: 'name',
    header: 'Skill',
    sortField: 'name',
    render: (skill) => <Typography sx={{ fontWeight: 600 }}>{skill.name}</Typography>,
  },
  {
    id: 'owner',
    header: 'Owner',
    render: (skill) => skill.owner?.name ?? 'Company',
  },
  { id: 'category', header: 'Category', sortField: 'category', render: (skill) => skill.category },
  {
    id: 'status',
    header: 'Status',
    render: (skill) => (
      <StatusChip
        tone={STATUS_TONES.skill[skill.status]}
        label={SKILL_STATUS_LABELS[skill.status]}
      />
    ),
  },
];

/** Manage Skills (ADM11). */
export function SkillsPage() {
  const list = useListParams(FILTERS, { sort: 'name' });
  const skills = skillResource.useList(list.query);
  const update = skillResource.useUpdate();
  const [editing, setEditing] = useState<SkillDto | null>(null);
  const [adding, setAdding] = useState(false);
  const statusChange = useStatusChange<SkillDto>({
    update: (id, status) => update.mutateAsync({ id, changes: { status: status as SkillStatus } }),
    successMessage: (skill, status) =>
      status === 'inactive' ? `${skill.name} was deactivated.` : `${skill.name} was reactivated.`,
  });
  const isFiltered = Boolean(list.q || list.filters.status);

  return (
    <>
      <PageHeader
        title="Skills"
        description="Company skills you add are offered to everyone. Employees also add their own while logging learning time."
        action={
          <Button variant="contained" startIcon={<AddRounded />} onClick={() => setAdding(true)}>
            Add skill
          </Button>
        }
      />
      <Paper variant="outlined">
        <ListToolbar>
          <SearchField label="Search skills" value={list.q} onChange={list.setSearch} />
          <FilterSelect
            label="Status"
            value={list.filters.status}
            options={STATUS_OPTIONS}
            onChange={(value) => list.setFilter('status', value)}
          />
        </ListToolbar>
        <DataTable
          caption="Skills"
          columns={COLUMNS}
          rows={skills.data?.data}
          getRowId={(skill) => skill.id}
          isLoading={skills.isPending}
          isFetching={skills.isFetching}
          error={skills.error}
          onRetry={() => void skills.refetch()}
          emptyMessage={
            isFiltered
              ? 'No skills match these filters.'
              : 'No skills yet. Add a company skill, or employees add their own while logging.'
          }
          sort={list.sort}
          onSortChange={list.setSort}
          page={list.page}
          pageSize={list.pageSize}
          totalItems={skills.data?.meta.totalItems ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          rowActions={(skill) => (
            <RowActionsMenu
              label={`Actions for ${skill.name}`}
              actions={[
                {
                  label: 'Edit',
                  icon: <EditOutlined fontSize="small" />,
                  onClick: () => setEditing(skill),
                },
                {
                  label: 'Deactivate',
                  icon: <BlockOutlined fontSize="small" />,
                  tone: 'danger',
                  hidden: skill.status !== 'active',
                  onClick: () => statusChange.request(skill, 'inactive'),
                },
                {
                  label: 'Reactivate',
                  icon: <RestartAltOutlined fontSize="small" />,
                  hidden: skill.status === 'active',
                  onClick: () => statusChange.apply(skill, 'active'),
                },
              ]}
            />
          )}
        />
      </Paper>

      {adding && <SkillFormDialog onClose={() => setAdding(false)} />}
      {editing && <SkillFormDialog skill={editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={statusChange.pending !== null}
        title={`Deactivate ${statusChange.pending?.item.name ?? 'skill'}?`}
        message="It will no longer be offered for new learning entries. Time already logged against it stays in reports."
        confirmLabel="Deactivate"
        tone="danger"
        isWorking={statusChange.isWorking}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.cancel}
      />
    </>
  );
}
