import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router';
import { DateRangeFilter, ListToolbar } from '../../components/data/ListToolbar';
import { PageHeader } from '../../components/layout/PageHeader';
import { useListParams } from '../../hooks/useListParams';
import { EntryTable } from '../entries/EntryTable';
import { useEntries } from '../../api/hooks/entries.api';
import { RouteTabs } from '../../components/layout/RouteTabs';
import { memberTabs, teamSearch } from './team-links';
import { useTeamMembers } from '../../api/hooks/team.api';

const FILTERS = ['from', 'to'] as const;

/**
 * A member's full history for their Team Lead (TL04), read-only. The server shows only entries
 * logged in the lead's team (D01) and refuses anyone who is not a current member.
 */
export function MemberHistoryPage() {
  const { memberId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const teamId = searchParams.get('teamId') ?? undefined;
  const members = useTeamMembers(teamId);
  const member = members.data?.find((candidate) => candidate.id === memberId);
  const list = useListParams(FILTERS, { sort: '-date' });
  const entries = useEntries({ kind: 'team-member', memberId, teamId }, list.query);
  const { from, to } = list.filters;

  return (
    <>
      <PageHeader
        title={member?.name ?? 'Team member'}
        description="Their entries logged in this team, newest first. This history is read-only."
        action={
          <Button
            component={RouterLink}
            to={`/team/members${teamSearch(teamId)}`}
            startIcon={<ArrowBackRounded />}
          >
            Team members
          </Button>
        }
      />
      <RouteTabs
        label={member?.name ?? 'Team member'}
        tabs={memberTabs(memberId, teamId)}
        active="history"
      />
      <Paper variant="outlined">
        <ListToolbar>
          <DateRangeFilter
            from={from}
            to={to}
            onFromChange={(value) => list.setFilter('from', value)}
            onToChange={(value) => list.setFilter('to', value)}
          />
        </ListToolbar>
        <EntryTable
          caption={`Entries by ${member?.name ?? 'this team member'}`}
          list={list}
          entries={entries}
          emptyMessage={
            from || to ? 'No entries in these dates.' : 'No entries have been logged yet.'
          }
        />
      </Paper>
    </>
  );
}
