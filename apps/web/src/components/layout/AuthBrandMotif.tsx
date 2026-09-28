import Box from '@mui/material/Box';
import { primaryTint } from '../../app/theme';

/**
 * The logo's own bracket, echoed once, oversized and faint, behind the sign-in card: the one
 * deliberate flourish on an otherwise plain page, grounded in the actual mark rather than a
 * generic decoration. Static and `aria-hidden`, so it costs nothing under `prefers-reduced-motion`
 * and never competes with the form.
 */
export function AuthBrandMotif() {
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        position: 'fixed',
        top: '-16vw',
        left: '-16vw',
        width: 'min(60vw, 640px)',
        height: 'min(60vw, 640px)',
        borderTop: 'min(6vw, 64px) solid',
        borderLeft: 'min(6vw, 64px) solid',
        borderColor: primaryTint(0.08),
        borderTopLeftRadius: 24,
        pointerEvents: 'none',
        zIndex: -1,
        ...theme.applyStyles('dark', { borderColor: primaryTint(0.16) }),
      })}
    />
  );
}
