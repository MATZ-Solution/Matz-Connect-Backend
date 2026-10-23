import Typography from '@mui/material/Typography';
import type { ProfileDto, ProfileProjectRow } from '@matz/shared';
import { LocalDataTable, type LocalColumn } from '../../../components/data/LocalDataTable';
import { formatCalendarDate, formatHours } from '../../../utils/format/format';
import { useEntryTypeColour } from '../../reports/chart-colours';
import { HorizontalBarChart } from '../../reports/components/HorizontalBarChart';
import { ReportCard } from '../../reports/components/ReportCard';
import { share } from '../profile-format';

/** Where the project time went in the period: the projects, the hours, and when each was last worked. */
export function ProjectsCard({ profile }: { profile: ProfileDto }) {
  const colour = useEntryTypeColour();
  const { projects, employee } = profile;
  const projectHours = projects.reduce((total, project) => total + project.hours, 0);

  const columns: LocalColumn<ProfileProjectRow>[] = [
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
      id: 'share',
      header: 'Share',
      align: 'right',
      hideBelow: 'sm',
      sortValue: (row) => row.hours,
      render: (row) => share(row.hours, projectHours),
    },
    {
      id: 'lastWorked',
      header: 'Last worked',
      hideBelow: 'md',
      sortValue: (row) => row.lastWorked,
      render: (row) => formatCalendarDate(row.lastWorked),
    },
  ];

  return (
    <ReportCard
      title="Projects"
      description="The project work logged in this period, most hours first. Work on other teams' projects counts too."
      chart={
        <HorizontalBarChart
          title={`Hours per project logged by ${employee.name}`}
          unit="hours"
          formatValue={formatHours}
          series={[{ key: 'hours', label: 'Hours', colour: colour('project_work') }]}
          data={projects.map((row) => ({
            id: row.project.id,
            label: row.project.name,
            values: { hours: row.hours },
          }))}
        />
      }
    >
      <LocalDataTable
        caption="Hours per project"
        columns={columns}
        rows={projects}
        getRowId={(row) => row.project.id}
        emptyMessage="No project work was logged in this period."
        defaultSort="-hours"
      />
    </ReportCard>
  );
}
