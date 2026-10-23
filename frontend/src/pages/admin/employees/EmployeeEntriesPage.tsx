import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import { PERMISSIONS, ROLE_LABELS, type EmployeeDto } from '@matz/shared';
import { Link as RouterLink, useParams } from 'react-router';
import { DateRangeFilter, ListToolbar } from '../../../components/data/ListToolbar';
import { RowActionsMenu } from '../../../components/data/RowActionsMenu';
import { ErrorState } from '../../../components/feedback/ErrorState';
import { PageHeader } from '../../../components/layout/PageHeader';
import { RouteTabs } from '../../../components/layout/RouteTabs';
import { useAuth } from '../../../context/AuthProvider';
import { useListParams } from '../../../hooks/useListParams';
import { useAppSettings } from '../../../hooks/useAppSettings';
import { EntryTable, entryLabel } from '../../entries/EntryTable';
import { useEntries } from '../../../api/hooks/entries.api';
import { useEntryEditing } from '../../entries/useEntryEditing';
import { employeeTabs } from './employee-links';
import { useEmployee } from '../../../api/hooks/employees.api';

const FILTERS = ['from', 'to'] as const;

function EmployeeEntries({ employee }: { employee: EmployeeDto }) {
  const { can } = useAuth();
  const settings = useAppSettings();
  const owner = { id: employee.id, name: employee.name };
  const list = useListParams(FILTERS, { sort: '-date' });
  const entries = useEntries({ kind: 'employee', employeeId: employee.id }, list.query);
  const editing = useEntryEditing(settings.data?.companyTimezone, owner);
  const canCorrect = can(PERMISSIONS.ENTRIES_CORRECT_ANY);
  const { from, to } = list.filters;

  return (
    <>
      <PageHeader
        title={employee.name}
        description={[
          employee.team?.name ?? 'No team',
          ROLE_LABELS[employee.role],
          canCorrect &&
            'You can correct or delete any entry. Every change is recorded in the audit log.',
        ]
          .filter(Boolean)
          .join(' · ')}
        action={
          <Button component={RouterLink} to="/admin/employees" startIcon={<ArrowBackRounded />}>
            Employees
          </Button>
        }
      />
      <RouteTabs label={employee.name} tabs={employeeTabs(employee.id)} active="history" />
      <Paper variant="outlined">
        <ListToolbar>
          <DateRangeFilter
            from={from}
            to={to}
            onFromChange={(value) => list.setFilter('from', value)}
            onToChange={(value) => list.setFilter('to', value)}
          />
        </ListToolbar>
        <EntryTable
          caption={`Entries by ${employee.name}`}
          list={list}
          entries={entries}
          emptyMessage={
            from || to
              ? 'No entries in these dates.'
              : `${employee.name} has not logged any entries yet.`
          }
          rowActions={
            canCorrect
              ? (entry) => (
                  <RowActionsMenu
                    label={`Actions for ${entryLabel(entry)}`}
                    actions={editing.actionsFor(entry)}
                  />
                )
              : undefined
          }
        />
      </Paper>
      {editing.dialogs}
    </>
  );
}

/**
 * Any employee's full history, whatever their team (ADM04), where an Admin can correct or delete
 * any entry, even one locked to its owner (ADM12, D10).
 */
export function EmployeeEntriesPage() {
  const { employeeId = '' } = useParams();
  const employee = useEmployee(employeeId);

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
  // Keyed so that a different employee starts with fresh filters and dialogs.
  return <EmployeeEntries key={employee.data.id} employee={employee.data} />;
}
