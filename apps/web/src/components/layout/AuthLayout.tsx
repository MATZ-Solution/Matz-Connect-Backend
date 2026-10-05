import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { GLOW_RING } from '../../app/theme';
import { COMPANY_NAME } from '../../core/branding';
import { usePageTitle } from '../../core/hooks/usePageTitle';
import { AmbientGlow } from './AmbientGlow';
import { AuthBrandMotif } from './AuthBrandMotif';
import { BrandMark } from './BrandMark';

const ASIDE_WIDTH = 240;
const ASIDE_GAP = 24;

/**
 * Centred card for the sign-in and password screens; full width on phones. An `aside` (the demo
 * accounts) sits beside the card on wide screens and below it on narrow ones.
 */
export function AuthLayout({
  title,
  description,
  children,
  aside,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
}) {
  usePageTitle(title);
  return (
    <Box
      component="main"
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: { xs: 'start center', sm: 'center' },
        bgcolor: 'background.default',
        px: 2,
        py: { xs: 4, sm: 6 },
        overflow: 'hidden',
      }}
    >
      <AuthBrandMotif />
      <AmbientGlow />
      <Box sx={{ width: '100%', maxWidth: 420 }}>
        <Box sx={{ mb: 4, display: 'flex', justifyContent: 'center' }}>
          <BrandMark subtitle={COMPANY_NAME} size="lg" />
        </Box>
        <Box sx={{ position: 'relative' }}>
          <Paper
            variant="outlined"
            sx={(theme) => ({
              overflow: 'hidden',
              boxShadow: '0 1px 2px rgba(22,33,29,0.04), 0 16px 40px -20px rgba(22,33,29,0.18)',
              ...theme.applyStyles('dark', { boxShadow: GLOW_RING }),
            })}
          >
            <Box sx={{ height: 4, background: 'linear-gradient(90deg, #1f5d55, #b6862c)' }} />
            <Box sx={{ p: { xs: 3, sm: 4 } }}>
              <Typography variant="h1" sx={{ fontSize: '1.5rem' }}>
                {title}
              </Typography>
              {description && (
                <Typography sx={{ mt: 1, color: 'text.secondary' }}>{description}</Typography>
              )}
              <Box sx={{ mt: 3 }}>{children}</Box>
            </Box>
          </Paper>
          {aside && (
            // Beside the card on wide screens without taking part in the layout, so the card
            // stays exactly centred; below it on narrower ones, where there is no room beside.
            <Box
              sx={{
                mt: { xs: 3, lg: 0 },
                width: { lg: ASIDE_WIDTH },
                position: { lg: 'absolute' },
                top: { lg: 0 },
                left: { lg: `calc(100% + ${ASIDE_GAP}px)` },
              }}
            >
              {aside}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
