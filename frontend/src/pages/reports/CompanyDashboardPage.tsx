import { REPORT_KINDS } from '@matz/shared';
import { PageHeader } from '../../components/layout/PageHeader';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { DashboardView } from './components/DashboardView';
import { ReportFilterBar } from './components/ReportFilterBar';
import { useDashboard } from '../../api/hooks/reports.api';

const FILTER_KEYS = ['from', 'to', 'teamId'] as const;

/**
 * Company Dashboard (ADM01): the Team Dashboard rolled up across every team, with project and
 * skill breakdowns company-wide. The only dashboard that can be filtered by team (Section 7).
 */
export function CompanyDashboardPage() {
  const { filters, setFilters } = useUrlFilters(FILTER_KEYS);
  const dashboard = useDashboard('company', filters);

  return (
    <>
      <PageHeader
        title="Company dashboard"
        description="Time, projects and skills across every team."
      />
      <ReportFilterBar
        filters={filters}
        onChange={setFilters}
        range={dashboard.data?.range}
        team={{ required: false }}
      />
      <DashboardView dashboard={dashboard} filters={filters} reports={REPORT_KINDS} />
    </>
  );
}
