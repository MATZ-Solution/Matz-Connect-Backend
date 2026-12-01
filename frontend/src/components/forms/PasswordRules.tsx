import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PASSWORD_RULES } from '@matz/shared';

/** Read out by screen readers, which cannot see the tick. */
const heardOnly = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

/** What a new password needs, each item ticked off as it is typed (DEC-076). */
export function PasswordRules({ password }: { password: string }) {
  return (
    <Box
      component="ul"
      aria-label="Your password needs"
      sx={{ listStyle: 'none', m: 0, px: 1, display: 'grid', gap: 0.5 }}
    >
      {PASSWORD_RULES.map((rule) => {
        const done = rule.test(password);
        const Icon = done ? CheckCircleRounded : RadioButtonUncheckedRounded;
        return (
          <Box
            component="li"
            key={rule.label}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              color: done ? 'success.main' : 'text.secondary',
            }}
          >
            <Icon aria-hidden sx={{ fontSize: 16 }} />
            <Typography variant="body2" component="span">
              {rule.label}
              <Box component="span" sx={heardOnly}>
                {done ? ', done' : ', still needed'}
              </Box>
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
