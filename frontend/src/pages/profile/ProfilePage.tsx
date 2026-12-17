import Box from '@mui/material/Box';
import { useMatch } from 'react-router';
import { PageHeader } from '../../components/layout/PageHeader';
import { RouteTabs } from '../../components/layout/RouteTabs';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { AccountCard } from './AccountCard';
import { ChangePasswordCard } from './ChangePasswordCard';
import { PersonalDetailsCard } from '../../components/data/PersonalDetailsCard';
import { useMyDetails } from '../../api/hooks/profile.api';
import { ProfileOverview } from './overview/ProfileOverview';

const PERIOD_KEYS = ['from', 'to'] as const;
const ACCOUNT_PATH = '/profile/account';

const TABS = [
  { value: 'overview', label: 'Overview', to: '/profile' },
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
  const { filters, setFilters } = useUrlFilters(PERIOD_KEYS);

  return (
    <>
      <PageHeader
        title="My profile"
        description="Your work and learning, from the entries you have logged."
      />
      <RouteTabs label="My profile" tabs={TABS} active={onAccount ? 'account' : 'overview'} />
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
          <MyDetails />
        </Box>
      ) : (
        <ProfileOverview subject={{ kind: 'me' }} filters={filters} onFiltersChange={setFilters} />
      )}
    </>
  );
}

/** DEC-086: the person's own record, to read; the Admin is the one who changes it. */
function MyDetails() {
  const details = useMyDetails();
  if (!details.data) return null;
  return (
    <Box sx={{ gridColumn: '1 / -1' }}>
      <PersonalDetailsCard
        details={details.data}
        note="Only your Admin can change these. To correct anything, ask them."
      />
    </Box>
  );
}
