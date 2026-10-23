import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Button from '@mui/material/Button';
import { Link as RouterLink, useParams } from 'react-router';
import { PageHeader } from '../../components/layout/PageHeader';
import { RouteTabs } from '../../components/layout/RouteTabs';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { ProfileOverview } from '../profile/overview/ProfileOverview';
import { memberTabs, teamSearch } from './team-links';
import { useTeamMembers } from '../../api/hooks/team.api';

const FILTER_KEYS = ['from', 'to', 'teamId'] as const;

/**
 * A member's work and learning for their Team Lead (TL06). The server shows only what they logged
 * in the lead's team (D01), leaves out their email, and refuses anyone who is not a current member.
 */
export function MemberOverviewPage() {
  const { memberId = '' } = useParams();
  const { filters, setFilters } = useUrlFilters(FILTER_KEYS);
  const members = useTeamMembers(filters.teamId);
  const member = members.data?.find((candidate) => candidate.id === memberId);

  return (
    <>
      <PageHeader
        title={member?.name ?? 'Team member'}
        description="Their work and learning in this team, from the entries they have logged."
        action={
          <Button
            component={RouterLink}
            to={`/team/members${teamSearch(filters.teamId)}`}
            startIcon={<ArrowBackRounded />}
          >
            Team members
          </Button>
        }
      />
      <RouteTabs
        label={member?.name ?? 'Team member'}
        tabs={memberTabs(memberId, filters.teamId)}
        active="overview"
      />
      <ProfileOverview
        subject={{ kind: 'team-member', id: memberId }}
        filters={filters}
        onFiltersChange={setFilters}
      />
    </>
  );
}
