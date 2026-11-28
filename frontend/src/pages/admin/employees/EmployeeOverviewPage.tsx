import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { Link as RouterLink, useParams } from 'react-router';
import { ErrorState } from '../../../components/feedback/ErrorState';
import { PageHeader } from '../../../components/layout/PageHeader';
import { RouteTabs } from '../../../components/layout/RouteTabs';
import { useUrlFilters } from '../../../hooks/useUrlFilters';
import { ProfileOverview } from '../../profile/overview/ProfileOverview';
import { employeeTabs } from './employee-links';
import { useEmployee } from '../../../api/hooks/employees.api';

const PERIOD_KEYS = ['from', 'to'] as const;

/** ADM16: any employee's work and learning, whatever their team. */
export function EmployeeOverviewPage() {
  const { employeeId = '' } = useParams();
  const employee = useEmployee(employeeId);
  const { filters, setFilters } = useUrlFilters(PERIOD_KEYS);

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
  return (
    <>
      <PageHeader
        title={employee.data.name}
        description="Their work and learning, from the entries they have logged, across every team."
        action={
          <Button component={RouterLink} to="/admin/employees" startIcon={<ArrowBackRounded />}>
            Employees
          </Button>
        }
      />
      <RouteTabs label={employee.data.name} tabs={employeeTabs(employeeId)} active="overview" />
      <ProfileOverview
        subject={{ kind: 'employee', id: employeeId }}
        filters={filters}
        onFiltersChange={setFilters}
        showBurndown
      />
    </>
  );
}
