import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  ENTRY_STATUS_LABELS,
  usesStatus,
  ENTRY_TYPE_LABELS,
  type EntryType,
  type ListResponse,
  type LogEntryDto,
} from '@matz/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { DataTable, type Column } from '../../components/data/DataTable';
import { STATUS_TONES, StatusChip } from '../../components/data/StatusChip';
import { formatCalendarDate, formatHours, formatTimeRange } from '../../utils/format/format';
import { useEntryTypeColour } from '../reports/chart-colours';
import { ENTRY_TYPE_ICONS } from './entry-type-icons';

const COLUMNS: Column<LogEntryDto>[] = [
  {
    id: 'date',
    header: 'Date',
    sortField: 'date',
    render: (entry) => (
      <>
        <Typography sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
          {formatCalendarDate(entry.date)}
        </Typography>
        <Typography
          variant="body2"
          sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
        >
          {formatTimeRange(entry.startTime, entry.endTime)}
        </Typography>
      </>
    ),
  },
  { id: 'type', header: 'Type', render: (entry) => <EntryTypeLabel type={entry.entryType} /> },
  {
    id: 'reference',
    header: 'Project / skill',
    hideBelow: 'sm',
    render: (entry) => {
      const reference = entry.project?.name ?? entry.skill?.name;
      return (
        <Box sx={{ minWidth: 220, whiteSpace: 'normal' }}>
          {reference && <Typography sx={{ fontWeight: 600 }}>{reference}</Typography>}
          <Typography
            variant="body2"
            sx={{
              color: reference ? 'text.secondary' : 'text.primary',
              overflowWrap: 'anywhere',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {entry.description}
          </Typography>
        </Box>
      );
    },
  },
  {
    id: 'hours',
    header: 'Hours',
    align: 'right',
    render: (entry) => (
      <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {formatHours(entry.hours)}
      </Box>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    hideBelow: 'sm',
    render: (entry) =>
      usesStatus(entry.entryType) ? (
        <StatusChip
          tone={STATUS_TONES.entry[entry.status]}
          label={ENTRY_STATUS_LABELS[entry.status]}
        />
      ) : null,
  },
];

/** An entry type with its icon; the name is always written out (not colour alone). */
function EntryTypeLabel({ type }: { type: EntryType }) {
  const Icon = ENTRY_TYPE_ICONS[type];
  const colourFor = useEntryTypeColour();
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, whiteSpace: 'nowrap' }}>
      <Icon aria-hidden sx={{ fontSize: 18, color: colourFor(type) }} />
      {ENTRY_TYPE_LABELS[type]}
    </Box>
  );
}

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
