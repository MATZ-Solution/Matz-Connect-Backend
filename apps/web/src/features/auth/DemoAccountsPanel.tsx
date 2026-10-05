import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { primaryTint } from '../../app/theme';

/** The sample sign-ins the demo database is seeded with (DEC-025); remove this panel before real data. */
export const DEMO_PASSWORD = 'Demo-44zx-h8p4';

export const DEMO_ACCOUNTS = [
  { role: 'Admin', name: 'Talha Sheikh', email: 'talha.sheikh@matzsolutions.com' },
  { role: 'Team Lead', name: 'Ahmed Raza', email: 'ahmed.raza@matzsolutions.com' },
  { role: 'Employee', name: 'Ayesha Khan', email: 'ayesha.khan@matzsolutions.com' },
] as const;

/** A small, quiet list of demo sign-ins beside the form; a click fills the form in. */
export function DemoAccountsPanel({
  onPick,
}: {
  onPick: (credentials: { email: string; password: string }) => void;
}) {
  return (
    <Box
      component="aside"
      aria-labelledby="demo-accounts-title"
      sx={{
        p: 1.5,
        borderRadius: 2,
        border: '1px dashed',
        borderColor: 'divider',
        fontSize: '0.75rem',
        color: 'text.secondary',
      }}
    >
      <Typography
        id="demo-accounts-title"
        variant="h2"
        sx={{ fontSize: '0.6875rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}
      >
        Demo accounts
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 1, p: 0, display: 'grid', gap: 0.5 }}>
        {DEMO_ACCOUNTS.map((account) => (
          <li key={account.email}>
            <ButtonBase
              focusRipple
              onClick={() => onPick({ email: account.email, password: DEMO_PASSWORD })}
              aria-label={`Fill in the ${account.role} sign-in, ${account.name}`}
              sx={{
                width: '100%',
                display: 'block',
                px: 1,
                py: 0.5,
                borderRadius: 1,
                textAlign: 'left',
                '&:hover': { bgcolor: primaryTint(0.1) },
              }}
            >
              <Box
                component="span"
                sx={{ display: 'block', color: 'text.primary', fontWeight: 600 }}
              >
                {account.role}
              </Box>
              <Box component="span" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
                {account.email}
              </Box>
            </ButtonBase>
          </li>
        ))}
      </Box>
      <Box sx={{ mt: 1, px: 1 }}>
        Password:{' '}
        <Box component="code" sx={{ color: 'text.primary', fontWeight: 600 }}>
          {DEMO_PASSWORD}
        </Box>
      </Box>
    </Box>
  );
}
