import Box from '@mui/material/Box';
import { useMatch } from 'react-router';
import { PageHeader } from '../../components/layout/PageHeader';
import { RouteTabs } from '../../components/layout/RouteTabs';
import { useUrlFilters } from '../../core/hooks/useUrlFilters';
import { AccountCard } from './AccountCard';
import { ChangePasswordCard } from './ChangePasswordCard';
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
        </Box>
      ) : (
        <ProfileOverview subject={{ kind: 'me' }} filters={filters} onFiltersChange={setFilters} />
      )}
    </>
  );
}
