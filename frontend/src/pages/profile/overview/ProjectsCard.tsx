import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import type { ProfileDto, ProfileProjectRow } from '@matz/shared';
import { LocalDataTable, type LocalColumn } from '../../../components/data/LocalDataTable';
import { formatCalendarDate, formatHours } from '../../../utils/format/format';
import { EmptyState } from '../../../components/feedback/EmptyState';
import { ReportCard } from '../../reports/components/ReportCard';
import { share, shortDate } from '../profile-format';

/** Each project as one readable line: its name and hours, and its share as a bar. */
function ProjectList({ rows, total }: { rows: readonly ProfileProjectRow[]; total: number }) {
  return (
    <Box
      component="ul"
      aria-label="Hours by project"
      sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 2.5 }}
    >
      {[...rows]
        .sort((a, b) => b.hours - a.hours)
        .map((row) => (
          <Box component="li" key={row.project.id}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <Typography sx={{ fontWeight: 700, minWidth: 0 }}>{row.project.name}</Typography>
              <Typography sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                {formatHours(row.hours)}
              </Typography>
            </Box>
            <LinearProgress
              aria-hidden
              variant="determinate"
              value={total > 0 ? (row.hours / total) * 100 : 0}
              sx={{ height: 8, borderRadius: 4, my: 0.75 }}
            />
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {share(row.hours, total)} of project time · {row.team.name} · last worked{' '}
              {shortDate(row.lastWorked)}
            </Typography>
          </Box>
        ))}
    </Box>
  );
}

/** Where the project time went in the period: the projects, the hours, and when each was last worked. */
export function ProjectsCard({ profile }: { profile: ProfileDto }) {
  const { projects } = profile;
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
      description="Most hours first. Work on other teams' projects counts too."
      chart={
        projects.length === 0 ? (
          <EmptyState title="No project work was logged in this period." />
        ) : (
          <ProjectList rows={projects} total={projectHours} />
        )
      }
    >
      {projects.length > 0 && (
        <LocalDataTable
          caption="Hours per project"
          columns={columns}
          rows={projects}
          getRowId={(row) => row.project.id}
          emptyMessage="No project work was logged in this period."
          defaultSort="-hours"
        />
      )}
    </ReportCard>
  );
}
