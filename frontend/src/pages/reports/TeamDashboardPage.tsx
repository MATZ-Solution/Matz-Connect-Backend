import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import type { ReportKind } from '@matz/shared';
import { Link as RouterLink } from 'react-router';
import { EmptyState } from '../../components/feedback/EmptyState';
import { PageHeader } from '../../components/layout/PageHeader';
import { useCurrentUser } from '../../context/AuthProvider';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { teamSearch } from '../team/team-links';
import { useChoosesTeam } from '../../api/hooks/team.api';
import { DashboardView } from './components/DashboardView';
import { ReportFilterBar } from './components/ReportFilterBar';
import { useDashboard } from '../../api/hooks/reports.api';

const FILTER_KEYS = ['from', 'to', 'teamId'] as const;
/** Section 5: hours per member, hours per project and learning efficiency (TL01, TL02). */
const TEAM_REPORTS: readonly ReportKind[] = [
  'employee-hours',
  'project-hours',
  'employee-learning',
];

/** Team Dashboard (TL01, TL02, TL05): a Team Lead's own team, or the team an Admin picks (D20). */
export function TeamDashboardPage() {
  const user = useCurrentUser();
  const choosesTeam = useChoosesTeam();
  const { filters, setFilters } = useUrlFilters(FILTER_KEYS);
  const ready = !choosesTeam || Boolean(filters.teamId);
  const dashboard = useDashboard('team', filters, { enabled: ready });
  const teamName = dashboard.data?.team?.name ?? (choosesTeam ? undefined : user.team?.name);

  return (
    <>
      <PageHeader
        title="Team dashboard"
        description={teamName ? `How ${teamName} spends its time.` : 'How a team spends its time.'}
        action={
          <Button
            component={RouterLink}
            to={`/team/members${teamSearch(filters.teamId)}`}
            startIcon={<GroupsOutlined />}
          >
            Team members
          </Button>
        }
      />
      <ReportFilterBar
        filters={filters}
        onChange={setFilters}
        range={ready ? dashboard.data?.range : undefined}
        team={choosesTeam ? { required: true } : undefined}
      />
      {ready ? (
        <DashboardView dashboard={dashboard} filters={filters} reports={TEAM_REPORTS} />
      ) : (
        <Paper variant="outlined">
          <EmptyState icon={<GroupsOutlined />} title="Choose a team to see its dashboard." />
        </Paper>
      )}
    </>
  );
}
