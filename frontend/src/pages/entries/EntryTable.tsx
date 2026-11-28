import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  ENTRY_STATUS_LABELS,
  ENTRY_TYPE_LABELS,
  formatDuration,
  type ListResponse,
  type LogEntryDto,
} from '@matz/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { DataTable, type Column, type RowGroups } from '../../components/data/DataTable';
import { STATUS_TONES, StatusChip } from '../../components/data/StatusChip';
import { formatCalendarDate, formatHours, formatTimeRange } from '../../utils/format/format';
import { useEntryTypeColour } from '../reports/chart-colours';
import { ENTRY_TYPE_ICONS } from './entry-type-icons';

const COLUMNS: Column<LogEntryDto>[] = [
  {
    id: 'date',
    header: 'Date',
    sortField: 'date',
    whenGrouped: {
      header: 'Time',
      render: (entry) => (
        <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
          {formatTimeRange(entry.startTime, entry.endTime)}
        </Typography>
      ),
    },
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
  { id: 'type', header: 'Type', render: (entry) => <EntryTypeLabel entry={entry} /> },
  {
    id: 'reference',
    header: 'Project / skill / team',
    hideBelow: 'sm',
    onPhone: 'block',
    render: (entry) => {
      const reference = entry.project?.name ?? entry.skill?.name ?? entry.withTeam?.name;
      return (
        <Box sx={{ minWidth: { sm: 220 }, whiteSpace: 'normal' }}>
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
    header: 'Duration',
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
    onPhone: 'main',
    render: (entry) => (
      <StatusChip
        tone={STATUS_TONES.entry[entry.status]}
        label={ENTRY_STATUS_LABELS[entry.status]}
      />
    ),
  },
];

/** DEC-046: the wide table lists each day under its date, with what was logged that day. */
const BY_DAY: RowGroups<LogEntryDto> = {
  key: (entry) => entry.date,
  heading: (entries, partial) => {
    const total = formatDuration(entries.reduce((sum, entry) => sum + entry.minutes, 0));
    return (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 3, fontWeight: 700 }}>
        <span>{formatCalendarDate(entries[0]?.date ?? '')}</span>
        {/* A day split across pages must not pass for the whole day's total. */}
        <span>{partial ? `${total} on this page` : `Total ${total}`}</span>
      </Box>
    );
  },
  card: (entry, actions) => <EntryCard entry={entry} actions={actions} />,
  order: { ascending: 'Oldest first', descending: 'Newest first' },
};

/** DEC-047: an entry on a phone: its type, when and how long, status, and what it was. */
function EntryCard({ entry, actions }: { entry: LogEntryDto; actions: ReactNode }) {
  const reference = entry.project?.name ?? entry.skill?.name ?? entry.withTeam?.name;
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0, fontWeight: 700 }}>
          <EntryTypeLabel entry={entry} />
        </Box>
        {actions && <Box sx={{ my: -0.75, mr: -0.75 }}>{actions}</Box>}
      </Box>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          my: 0.5,
        }}
      >
        <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {`${formatTimeRange(entry.startTime, entry.endTime)} · ${formatHours(entry.hours)}`}
        </Typography>
        <StatusChip
          tone={STATUS_TONES.entry[entry.status]}
          label={ENTRY_STATUS_LABELS[entry.status]}
        />
      </Box>
      <Typography
        variant="body2"
        sx={{
          color: 'text.secondary',
          overflowWrap: 'anywhere',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {reference ? `${reference} · ${entry.description}` : entry.description}
      </Typography>
    </>
  );
}

/** An entry type with its icon; the name is always written out (not colour alone). */
function EntryTypeLabel({ entry }: { entry: LogEntryDto }) {
  const type = entry.entryType;
  const Icon = ENTRY_TYPE_ICONS[type];
  const colourFor = useEntryTypeColour();
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, whiteSpace: { sm: 'nowrap' } }}>
      <Icon aria-hidden sx={{ fontSize: 18, color: colourFor(type) }} />
      {entry.category?.name ?? ENTRY_TYPE_LABELS[type]}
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
      // Only date order keeps a day's entries together.
      groups={list.sort.replace(/^-/, '') === 'date' ? BY_DAY : undefined}
    />
  );
}

/** Row label for screen readers, e.g. "the 25 Sep 2026 09:00–10:30 entry". */
export function entryLabel(entry: LogEntryDto): string {
  return `the ${formatCalendarDate(entry.date)} ${formatTimeRange(entry.startTime, entry.endTime)} entry`;
}
