import Typography from '@mui/material/Typography';
import {
  ENTRY_STATUS_LABELS,
  ENTRY_TYPE_LABELS,
  type ListResponse,
  type LogEntryDto,
} from '@matz/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { DataTable, type Column } from '../../components/data/DataTable';
import { STATUS_TONES, StatusChip } from '../../components/data/StatusChip';
import { formatCalendarDate, formatHours, formatTimeRange } from '../../core/format/format';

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
  {
    id: 'description',
    header: 'Description',
    hideBelow: 'md',
    render: (entry) => (
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        {entry.description}
      </Typography>
    ),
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

/** Paging and sorting state, as returned by useListParams. */
interface ListState {
  page: number;
  pageSize: number;
  sort: string;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  setSort: (sort: string) => void;
}

/** A page of log entries, 25 rows by default and sortable by date (UI07). */
export function EntryTable({
  caption,
  list,
  entries,
  emptyMessage,
  rowActions,
}: {
  caption: string;
  list: ListState;
  entries: UseQueryResult<ListResponse<LogEntryDto>>;
  emptyMessage: ReactNode;
  rowActions?: (entry: LogEntryDto) => ReactNode;
}) {
  return (
    <DataTable
      caption={caption}
      columns={COLUMNS}
      rows={entries.data?.data}
      getRowId={(entry) => entry.id}
      isLoading={entries.isPending}
      isFetching={entries.isFetching}
      error={entries.error}
      onRetry={() => void entries.refetch()}
      emptyMessage={emptyMessage}
      sort={list.sort}
      onSortChange={list.setSort}
      page={list.page}
      pageSize={list.pageSize}
      totalItems={entries.data?.meta.totalItems ?? 0}
      onPageChange={list.setPage}
      onPageSizeChange={list.setPageSize}
      rowActions={rowActions}
    />
  );
}

/** Row label for screen readers, e.g. "the 25 Sep 2026 09:00–10:30 entry". */
export function entryLabel(entry: LogEntryDto): string {
  return `the ${formatCalendarDate(entry.date)} ${formatTimeRange(entry.startTime, entry.endTime)} entry`;
}
