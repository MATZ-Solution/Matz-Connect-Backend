import Typography from '@mui/material/Typography';
import type { ProjectHoursRow } from '@matz/shared';
import { formatHours } from '../../../utils/format/format';
import { useEntryTypeColour } from '../chart-colours';
import { HorizontalBarChart } from '../components/HorizontalBarChart';
import { ReportCard } from '../components/ReportCard';
import { LocalDataTable, type LocalColumn } from '../../../components/data/LocalDataTable';
import type { ReportFilters } from '../../../api/hooks/reports.api';

const COLUMNS: LocalColumn<ProjectHoursRow>[] = [
  {
    id: 'project',
    header: 'Project',
    sortValue: (row) => row.project.name,
    render: (row) => <Typography sx={{ fontWeight: 600 }}>{row.project.name}</Typography>,
  },
  {
    id: 'team',
    header: 'Team',
    hideBelow: 'sm',
    sortValue: (row) => row.team.name,
    render: (row) => row.team.name,
  },
  {
    id: 'hours',
    header: 'Hours',
    align: 'right',
    sortValue: (row) => row.hours,
    render: (row) => formatHours(row.hours),
  },
  {
    id: 'entries',
    header: 'Entries',
    align: 'right',
    sortValue: (row) => row.entries,
    render: (row) => row.entries,
  },
];

/**
 * Project Hours Summary (Section 7): man-hours and entries per project. A team's view includes
 * other teams' projects its members helped on (D18).
 */
export function ProjectHoursReport({
  rows,
  filters,
  scope,
}: {
  rows: readonly ProjectHoursRow[];
  filters: ReportFilters;
  scope: string;
}) {
  const colour = useEntryTypeColour();
  return (
    <ReportCard
      title="Hours per project"
      tableOpen={rows.length < 2}
      description="Man-hours and number of entries logged against each project."
      exportKind="project-hours"
      filters={filters}
      chart={
        <HorizontalBarChart
          title={`Hours per project logged by ${scope}`}
          formatValue={formatHours}
          series={[{ key: 'hours', label: 'Hours', colour: colour('project_work') }]}
          data={rows.map((row) => ({
            id: row.project.id,
            label: row.project.name,
            values: { hours: row.hours },
          }))}
        />
      }
    >
      <LocalDataTable
        caption="Hours per project"
        columns={COLUMNS}
        rows={rows}
        getRowId={(row) => row.project.id}
        emptyMessage="No project work was logged in this period."
        defaultSort="-hours"
      />
    </ReportCard>
  );
}
