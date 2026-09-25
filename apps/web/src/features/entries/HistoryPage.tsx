import LockOutlined from '@mui/icons-material/LockOutlined';
import Paper from '@mui/material/Paper';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ENTRY_STATUS_LABELS,
  ENTRY_TYPE_LABELS,
  type EntityRef,
  type LogEntryDto,
} from '@matz/shared';
import { DataTable, type Column } from '../../components/data/DataTable';
import { DateFilter, FilterSelect, ListToolbar } from '../../components/data/ListToolbar';
import { RowActionsMenu } from '../../components/data/RowActionsMenu';
import { STATUS_TONES, StatusChip } from '../../components/data/StatusChip';
import { PageHeader } from '../../components/layout/PageHeader';
import { formatCalendarDate, formatHours, formatTimeRange } from '../../core/format/format';
import { useListParams } from '../../core/hooks/useListParams';
import { useAppSettings } from '../../core/settings/useAppSettings';
import { useEntryFilters, useMyEntries } from './entries.api';
import { useEntryEditing } from './useEntryEditing';

const FILTERS = ['from', 'to', 'projectId', 'skillId'] as const;
const LOCKED_HINT =
  'Entries can only be changed on the day they were logged. Ask an Admin to correct it.';

const toOptions = (refs: readonly EntityRef[] | undefined) =>
  (refs ?? []).map((ref) => ({ value: ref.id, label: ref.name }));

const COLUMNS: Column<LogEntryDto>[] = [
  {
    id: 'date',
    header: 'Date',
    sortField: 'date',
    render: (entry) => (
      <Typography sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
        {formatCalendarDate(entry.date)}
      </Typography>
    ),
  },
  {
    id: 'time',
    header: 'Time',
    hideBelow: 'sm',
    render: (entry) => formatTimeRange(entry.startTime, entry.endTime),
  },
  { id: 'type', header: 'Type', render: (entry) => ENTRY_TYPE_LABELS[entry.entryType] },
  {
    id: 'reference',
    header: 'Project / skill',
    hideBelow: 'md',
    render: (entry) => entry.project?.name ?? entry.skill?.name ?? '—',
  },
  { id: 'hours', header: 'Hours', align: 'right', render: (entry) => formatHours(entry.hours) },
  {
    id: 'status',
    header: 'Status',
    hideBelow: 'sm',
    render: (entry) => (
      <StatusChip
        tone={STATUS_TONES.entry[entry.status]}
        label={ENTRY_STATUS_LABELS[entry.status]}
      />
    ),
  },
];

/** My History (EMP13–EMP15): only the caller's own entries, filterable, 25 per page (UI07). */
export function HistoryPage() {
  const settings = useAppSettings();
  const list = useListParams(FILTERS, { sort: '-date' });
  const entries = useMyEntries(list.query);
  const filters = useEntryFilters();
  const editing = useEntryEditing(settings.data?.companyTimezone);
  const { from, to, projectId, skillId } = list.filters;
  const isFiltered = Boolean(from || to || projectId || skillId);

  return (
    <>
      <PageHeader
        title="My history"
        description="Everything you have logged. Entries can be changed on the day they were logged."
      />
      <Paper variant="outlined">
        <ListToolbar>
          <DateFilter
            label="From"
            value={from}
            onChange={(value) => list.setFilter('from', value)}
          />
          <DateFilter
            label="To"
            value={to}
            min={from || undefined}
            onChange={(value) => list.setFilter('to', value)}
          />
          <FilterSelect
            label="Project"
            value={projectId}
            options={toOptions(filters.data?.projects)}
            onChange={(value) => list.setFilter('projectId', value)}
          />
          <FilterSelect
            label="Skill"
            value={skillId}
            options={toOptions(filters.data?.skills)}
            onChange={(value) => list.setFilter('skillId', value)}
          />
        </ListToolbar>
        <DataTable
          caption="My entries"
          columns={COLUMNS}
          rows={entries.data?.data}
          getRowId={(entry) => entry.id}
          isLoading={entries.isPending}
          isFetching={entries.isFetching}
          error={entries.error}
          onRetry={() => void entries.refetch()}
          emptyMessage={
            isFiltered ? 'No entries match these filters.' : 'You have not logged any entries yet.'
          }
          sort={list.sort}
          onSortChange={list.setSort}
          page={list.page}
          pageSize={list.pageSize}
          totalItems={entries.data?.meta.totalItems ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          rowActions={(entry) =>
            entry.editable ? (
              <RowActionsMenu
                label={`Actions for the ${formatCalendarDate(entry.date)} ${formatTimeRange(entry.startTime, entry.endTime)} entry`}
                actions={editing.actionsFor(entry)}
              />
            ) : (
              <Tooltip title={LOCKED_HINT}>
                <LockOutlined
                  fontSize="small"
                  sx={{ color: 'text.disabled', mr: 1 }}
                  aria-label="Locked"
                />
              </Tooltip>
            )
          }
        />
      </Paper>
      {editing.dialogs}
    </>
  );
}
