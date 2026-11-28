import FolderOutlined from '@mui/icons-material/FolderOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { DashboardDto, ReportKind } from '@matz/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ErrorState } from '../../../components/feedback/ErrorState';
import { SectionTabs } from '../../../components/layout/SectionTabs';
import { formatDateRange } from '../../../utils/format/format';
import type { ReportFilters } from '../../../api/hooks/reports.api';
import { EmployeeHoursReport } from '../views/EmployeeHoursReport';
import { EmployeeLearningReport, SkillReport } from '../views/LearningReports';
import { ProjectHoursReport } from '../views/ProjectHoursReport';
import { StatTiles } from './StatTiles';

interface ViewProps {
  data: DashboardDto;
  filters: ReportFilters;
  scope: string;
}

/** The Section 7 report views, by kind, so each screen lists the ones it shows. */
const REPORT_VIEWS: Readonly<Record<ReportKind, (props: ViewProps) => ReactNode>> = {
  'employee-hours': ({ data, ...props }) => (
    <EmployeeHoursReport rows={data.employeeHours} {...props} />
  ),
  'project-hours': ({ data, ...props }) => (
    <ProjectHoursReport rows={data.projectHours} {...props} />
  ),
  'employee-learning': ({ data, ...props }) => (
    <EmployeeLearningReport rows={data.learning} {...props} />
  ),
  skills: ({ data, ...props }) => <SkillReport rows={data.skills} {...props} />,
};

const REPORT_TABS = {
  'employee-hours': { label: 'People', icon: GroupsOutlined },
  'project-hours': { label: 'Projects', icon: FolderOutlined },
  'employee-learning': { label: 'Learning', icon: SchoolOutlined },
  skills: { label: 'Skills', icon: WorkspacePremiumOutlined },
} as const satisfies Record<ReportKind, object>;

function DashboardSkeleton({ showTiles }: { showTiles: boolean }) {
  return (
    <Stack spacing={3} role="status" aria-label="Loading figures">
      {showTiles && (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, 1fr)' },
          }}
        >
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={104} />
          ))}
        </Box>
      )}
      <Skeleton variant="rounded" height={320} />
    </Stack>
  );
}

/**
 * A dashboard's body: stat tiles, then the chosen report views, one at a time, all for the same
 * filters.
 * While new figures load, the current ones stay on screen, dimmed, instead of a skeleton flash.
 */
export function DashboardView({
  dashboard,
  filters,
  reports,
  showTiles = true,
}: {
  dashboard: UseQueryResult<DashboardDto>;
  filters: ReportFilters;
  reports: readonly ReportKind[];
  showTiles?: boolean;
}) {
  const { data } = dashboard;
  if (dashboard.error && !data) {
    return <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />;
  }
  if (!data) return <DashboardSkeleton showTiles={showTiles} />;

  const scope = data.team?.name ?? 'the company';
  return (
    <Stack
      spacing={3}
      aria-busy={dashboard.isFetching}
      sx={{ opacity: dashboard.isPlaceholderData ? 0.6 : 1, transition: 'opacity 150ms' }}
    >
      <Typography role="status" sx={{ color: 'text.secondary' }}>
        Figures for {data.team ? `${data.team.name}, ` : 'every team, '}
        {formatDateRange(data.range.from, data.range.to)}.
      </Typography>
      {showTiles && (
        <StatTiles
          range={data.range}
          selected={data.selected}
          activeProjects={data.tiles.activeProjects}
        />
      )}
      <SectionTabs
        label="Which report"
        sections={reports.map((kind) => ({
          id: kind,
          ...REPORT_TABS[kind],
          content: REPORT_VIEWS[kind]({ data, filters, scope }),
        }))}
      />
    </Stack>
  );
}
