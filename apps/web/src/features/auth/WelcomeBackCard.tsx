import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { PRIMARY_COLOUR, primaryTint, secondaryTint } from '../../app/theme';
import { UserAvatar } from '../../components/data/UserAvatar';
import type { RememberedAccount } from '../../core/auth/remembered-account';

/**
 * The account that last signed in on this browser (EMP01): enough to greet them by name and
 * skip retyping the email, but a name and email are never enough to sign them in on their own
 * (CI02) — the click below jumps straight to the password field, it does not sign anyone in.
 */
export function WelcomeBackCard({
  account,
  onContinue,
  onUseAnother,
}: {
  account: RememberedAccount;
  onContinue: () => void;
  onUseAnother: () => void;
}) {
  return (
    <Box sx={{ mb: 3 }}>
      <ButtonBase
        onClick={onContinue}
        focusRipple
        aria-label={`Continue as ${account.name}, ${account.email}`}
        sx={(theme) => ({
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          p: 2,
          borderRadius: 3,
          textAlign: 'left',
          border: '1px solid',
          borderColor: primaryTint(0.35),
          background: `linear-gradient(135deg, ${primaryTint(0.14)}, ${secondaryTint(0.1)})`,
          boxShadow: `0 0 0 1px ${primaryTint(0.08)}, 0 12px 28px -18px ${primaryTint(0.55)}`,
          '@media (prefers-reduced-motion: no-preference)': {
            transition: 'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
          },
          '&:hover, &:focus-visible': {
            borderColor: PRIMARY_COLOUR,
            '@media (prefers-reduced-motion: no-preference)': { transform: 'translateY(-1px)' },
          },
          // A fuller glass-and-glow in the dark scheme, matching the rest of the app (DEC-024);
          // a quieter tinted, bordered version in light mode, which stays flat everywhere else.
          ...theme.applyStyles('dark', {
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            boxShadow: `0 0 0 1px ${primaryTint(0.3)}, 0 16px 40px -18px ${primaryTint(0.7)}`,
          }),
        })}
      >
        <UserAvatar name={account.name} size={44} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{account.name}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {account.email}
          </Typography>
        </Box>
        <ArrowForwardRounded aria-hidden sx={{ color: 'primary.main', flexShrink: 0 }} />
      </ButtonBase>
      <Typography variant="body2" sx={{ mt: 1.5, textAlign: 'center' }}>
        <Link component="button" type="button" onClick={onUseAnother}>
          Not you? Sign in with a different account
        </Link>
      </Typography>
    </Box>
  );
}
