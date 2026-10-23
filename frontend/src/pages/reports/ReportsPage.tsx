import Stack from '@mui/material/Stack';
import { REPORT_KINDS } from '@matz/shared';
import { PageHeader } from '../../components/layout/PageHeader';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { DashboardView } from './components/DashboardView';
import { ReportCard } from './components/ReportCard';
import { ReportFilterBar } from './components/ReportFilterBar';
import { useDashboard } from '../../api/hooks/reports.api';

const FILTER_KEYS = ['from', 'to'] as const;

/**
 * Reports & Export (ADM02, ADM03): the four summary reports for any date range, and the raw
 * entries behind them, each exportable to CSV or Excel for every team (D19).
 */
export function ReportsPage() {
  const { filters, setFilters } = useUrlFilters(FILTER_KEYS);
  const dashboard = useDashboard('company', filters);

  return (
    <>
      <PageHeader
        title="Reports & export"
        description="The summary reports for any date range. Export any of them, or the raw entries, to CSV or Excel."
      />
      <ReportFilterBar filters={filters} onChange={setFilters} range={dashboard.data?.range} />
      <Stack spacing={3}>
        <ReportCard
          title="Raw log entries"
          description="Every entry in the period from every team, one row per entry."
          exportKind="entries"
          filters={filters}
        />
        <DashboardView
          dashboard={dashboard}
          filters={filters}
          reports={REPORT_KINDS}
          showTiles={false}
        />
      </Stack>
    </>
  );
}
