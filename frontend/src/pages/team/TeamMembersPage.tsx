import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import { EMPLOYEE_STATUS_LABELS, ROLE_LABELS, type TeamMemberDto } from '@matz/shared';
import { Link as RouterLink } from 'react-router';
import { ListToolbar } from '../../components/data/ListToolbar';
import { STATUS_TONES, StatusChip } from '../../components/data/StatusChip';
import { PersonCell } from '../../components/data/UserAvatar';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { PageHeader } from '../../components/layout/PageHeader';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { LocalDataTable, type LocalColumn } from '../../components/data/LocalDataTable';
import { TeamFilter } from './TeamFilter';
import { teamSearch } from './team-links';
import { useChoosesTeam, useTeamMembers } from '../../api/hooks/team.api';

const FILTER_KEYS = ['teamId'] as const;

function columns(teamId: string | undefined): LocalColumn<TeamMemberDto>[] {
  return [
    {
      id: 'name',
      header: 'Name',
      sortValue: (member) => member.name,
      render: (member) => (
        <PersonCell name={member.name}>
          <Link
            component={RouterLink}
            to={`/team/members/${member.id}${teamSearch(teamId)}`}
            sx={{ fontWeight: 600 }}
          >
            {member.name}
          </Link>
        </PersonCell>
      ),
    },
    {
      id: 'overview',
      header: 'Overview',
      render: (member) => (
        <Link
          component={RouterLink}
          to={`/team/members/${member.id}/overview${teamSearch(teamId)}`}
          aria-label={`Overview of ${member.name}`}
        >
          View
        </Link>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      sortValue: (member) => ROLE_LABELS[member.role],
      render: (member) => ROLE_LABELS[member.role],
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (member) => EMPLOYEE_STATUS_LABELS[member.status],
      render: (member) => (
        <StatusChip
          tone={STATUS_TONES.employee[member.status]}
          label={EMPLOYEE_STATUS_LABELS[member.status]}
        />
      ),
    },
  ];
}

/** Team Members (TL03): who is in the team and their status, read-only, each opening TL04. */
export function TeamMembersPage() {
  const choosesTeam = useChoosesTeam();
  const { filters, setFilters } = useUrlFilters(FILTER_KEYS);
  const ready = !choosesTeam || Boolean(filters.teamId);
  const members = useTeamMembers(filters.teamId, { enabled: ready });

  return (
    <>
      <PageHeader
        title="Team members"
        description="Everyone in the team and their status. Select a name to see their history."
        action={
          <Button
            component={RouterLink}
            to={`/team/dashboard${teamSearch(filters.teamId)}`}
            startIcon={<InsightsOutlined />}
          >
            Team dashboard
          </Button>
        }
      />
      <Paper variant="outlined">
        {choosesTeam && (
          <ListToolbar>
            <TeamFilter
              value={filters.teamId ?? ''}
              required
              onChange={(teamId) => setFilters({ teamId })}
            />
          </ListToolbar>
        )}
        {!ready ? (
          <EmptyState icon={<GroupsOutlined />} title="Choose a team to see its members." />
        ) : members.error && !members.data ? (
          <ErrorState error={members.error} onRetry={() => void members.refetch()} />
        ) : (
          <LocalDataTable
            caption="Team members"
            columns={columns(filters.teamId)}
            rows={members.data}
            isLoading={members.isPending}
            getRowId={(member) => member.id}
            emptyMessage="This team has no members yet."
            defaultSort="name"
          />
        )}
      </Paper>
    </>
  );
}
