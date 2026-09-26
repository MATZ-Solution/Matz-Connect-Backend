import Box from '@mui/material/Box';
import { PageHeader } from '../../components/layout/PageHeader';
import { AccountCard } from './AccountCard';
import { ChangePasswordCard } from './ChangePasswordCard';

/** My Profile (EMP03, EMP04): account details are read-only; only the password can change. */
export function ProfilePage() {
  return (
    <>
      <PageHeader title="My profile" />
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
    </>
  );
}
