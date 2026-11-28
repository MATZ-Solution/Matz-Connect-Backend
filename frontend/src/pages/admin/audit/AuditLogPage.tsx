import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ACTION_VALUES,
  toOptions,
  type AuditRecordDto,
  type ListResponse,
} from '@matz/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { DataTable, type Column } from '../../../components/data/DataTable';
import { DateRangeFilter, FilterSelect, ListToolbar } from '../../../components/data/ListToolbar';
import { AUDIT_TONES, StatusChip } from '../../../components/data/StatusChip';
import { PersonCell } from '../../../components/data/UserAvatar';
import { PageHeader } from '../../../components/layout/PageHeader';
import { apiRequest, type QueryParams } from '../../../api/client';
import { formatDateTime } from '../../../utils/format/format';
import { useListParams } from '../../../hooks/useListParams';
import { useAppSettings } from '../../../hooks/useAppSettings';
import { AuditChanges } from './AuditChanges';
import { readableLabel } from './audit-changes';

const FILTERS = ['action', 'from', 'to'] as const;
const ACTION_OPTIONS = toOptions(AUDIT_ACTION_VALUES, AUDIT_ACTION_LABELS);

function useAuditLog(query: QueryParams) {
  return useQuery({
    queryKey: ['audit-log', query],
    queryFn: () => apiRequest<ListResponse<AuditRecordDto>>('GET', '/audit-log', { query }),
    placeholderData: keepPreviousData,
  });
}

function columns(timeZone: string | undefined): Column<AuditRecordDto>[] {
  return [
    {
      id: 'createdAt',
      header: 'When',
      sortField: 'createdAt',
      render: (record) => (
        <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
          {timeZone ? formatDateTime(record.createdAt, timeZone) : ''}
        </Typography>
      ),
    },
    {
      id: 'actor',
      header: 'Who',
      render: (record) => (
        <PersonCell name={record.actor.name}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {record.actor.name}
          </Typography>
        </PersonCell>
      ),
    },
    {
      id: 'action',
      header: 'What',
      render: (record) => (
        <StatusChip tone={AUDIT_TONES[record.action]} label={AUDIT_ACTION_LABELS[record.action]} />
      ),
    },
    {
      id: 'target',
      header: 'Record',
      hideBelow: 'sm',
      onPhone: 'block',
      render: (record) => (
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere', whiteSpace: 'normal' }}>
          {readableLabel(record.target.label)}
        </Typography>
      ),
    },
    {
      id: 'changes',
      header: 'Details',
      hideBelow: 'md',
      onPhone: 'block',
      render: (record) => <AuditChanges record={record} />,
    },
  ];
}

/**
 * Audit Log (ADM13, D11): who changed what and when, with the values before and after. Records
 * cannot be edited or deleted, so the page offers no actions on them.
 */
export function AuditLogPage() {
  const settings = useAppSettings();
  const list = useListParams(FILTERS, { sort: '-createdAt' });
  const records = useAuditLog(list.query);
  const { action, from, to } = list.filters;

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Changes made by Admins to employees and to other people's entries. Records are permanent."
      />
      <Paper variant="outlined">
        <ListToolbar>
          <FilterSelect
            label="Change"
            value={action}
            options={ACTION_OPTIONS}
            onChange={(value) => list.setFilter('action', value)}
          />
          <DateRangeFilter
            from={from}
            to={to}
            onFromChange={(value) => list.setFilter('from', value)}
            onToChange={(value) => list.setFilter('to', value)}
          />
        </ListToolbar>
        <DataTable
          caption="Audit log"
          columns={columns(settings.data?.companyTimezone)}
          rows={records.data?.data}
          getRowId={(record) => record.id}
          isLoading={records.isPending}
          isFetching={records.isFetching}
          error={records.error}
          onRetry={() => void records.refetch()}
          emptyMessage={
            action || from || to ? 'No changes match these filters.' : 'No changes recorded yet.'
          }
          sort={list.sort}
          onSortChange={list.setSort}
          page={list.page}
          pageSize={list.pageSize}
          totalItems={records.data?.meta.totalItems ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
        />
      </Paper>
    </>
  );
}
