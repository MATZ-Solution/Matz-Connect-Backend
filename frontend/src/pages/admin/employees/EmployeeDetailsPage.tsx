import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router';
import { PersonalDetailsCard } from '../../../components/data/PersonalDetailsCard';
import { ErrorState } from '../../../components/feedback/ErrorState';
import { PageHeader } from '../../../components/layout/PageHeader';
import { RouteTabs } from '../../../components/layout/RouteTabs';
import { useEmployee } from '../../../api/hooks/employees.api';
import { employeeTabs } from './employee-links';
import { EmployeeFormDialog } from './EmployeeFormDialog';

/** DEC-086: an employee's ID and personal details for the Admin, to read without opening Edit. */
export function EmployeeDetailsPage() {
  const { employeeId = '' } = useParams();
  const employee = useEmployee(employeeId);
  const [editing, setEditing] = useState(false);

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
  const person = employee.data;
  return (
    <>
      <PageHeader
        title={person.name}
        description="Their employee ID and personal details. Only Admins see these."
        action={
          <Button component={RouterLink} to="/admin/employees" startIcon={<ArrowBackRounded />}>
            Employees
          </Button>
        }
      />
      <RouteTabs label={person.name} tabs={employeeTabs(employeeId)} active="details" />
      <PersonalDetailsCard
        details={person}
        action={
          <Button variant="outlined" startIcon={<EditOutlined />} onClick={() => setEditing(true)}>
            Edit details
          </Button>
        }
      />
      {editing && <EmployeeFormDialog employee={person} onClose={() => setEditing(false)} />}
    </>
  );
}
