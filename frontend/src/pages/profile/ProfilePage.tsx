import Box from '@mui/material/Box';
import { useMatch } from 'react-router';
import { useCurrentUser } from '../../context/AuthProvider';
import { PageHeader } from '../../components/layout/PageHeader';
import { RouteTabs } from '../../components/layout/RouteTabs';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { AccountCard } from './AccountCard';
import { ChangePasswordCard } from './ChangePasswordCard';
import { PersonalDetailsCard } from '../../components/data/PersonalDetailsCard';
import { useMyDetails } from '../../api/hooks/profile.api';
import { ProfileOverview } from './overview/ProfileOverview';

const PERIOD_KEYS = ['from', 'to'] as const;
const DETAILS_PATH = '/profile/details';
const ACCOUNT_PATH = '/profile/account';

const TABS = [
  { value: 'overview', label: 'Overview', to: '/profile' },
  { value: 'details', label: 'Personal details', to: DETAILS_PATH },
  { value: 'account', label: 'Account and password', to: ACCOUNT_PATH },
] as const;

/**
 * My Profile: an overview of the person's own work and learning (EMP18), and their account
 * details. Read-only apart from the password (EMP03, EMP04); the Admin can also change their
 * own email here, the one exception, since it is the only role that could otherwise only reach
 * that change by finding themselves in Manage Employees (ADM06).
 */
export function ProfilePage() {
  const onAccount = useMatch(ACCOUNT_PATH) !== null;
  const onDetails = useMatch(DETAILS_PATH) !== null;
  const active = onAccount ? 'account' : onDetails ? 'details' : 'overview';
  const { filters, setFilters } = useUrlFilters(PERIOD_KEYS);

  return (
    <>
      <PageHeader
        title="My profile"
        description="Your work and learning, from the entries you have logged."
      />
      <RouteTabs label="My profile" tabs={TABS} active={active} />
      {onAccount ? (
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
            alignItems: 'start',
          }}
        >
          <AccountCard />
          <ChangePasswordCard />
        </Box>
      ) : onDetails ? (
        <MyDetails />
      ) : (
        <ProfileOverview subject={{ kind: 'me' }} filters={filters} onFiltersChange={setFilters} />
      )}
    </>
  );
}

/**
 * DEC-086: the person's own record, on its own tab, to read. Employees and Team Leads are told
 * the Admin changes it; an Admin is not, as they change it themselves in Employees.
 */
function MyDetails() {
  const { role } = useCurrentUser();
  const details = useMyDetails();
  if (!details.data) return null;
  return (
    <PersonalDetailsCard
      details={details.data}
      note={
        role === 'admin'
          ? undefined
          : 'Only your Admin can change these. To correct anything, ask them.'
      }
    />
  );
}
