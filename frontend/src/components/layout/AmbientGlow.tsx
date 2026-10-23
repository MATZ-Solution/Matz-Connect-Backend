import Box from '@mui/material/Box';
import { primaryTint, secondaryTint } from '../../app/theme';

/**
 * Two soft, still colour fields behind the page, in the primary and secondary brand colours.
 * Dark mode only (DEC-024): light mode's surfaces stay flat and matte, as the prototype set them
 * (D12). Decorative and `aria-hidden`; it never moves, so it never competes for attention during
 * a full day of use, and it is unaffected by `prefers-reduced-motion` because it has none.
 */
export function AmbientGlow() {
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        position: 'fixed',
        inset: 0,
        zIndex: -1,
        overflow: 'hidden',
        pointerEvents: 'none',
        opacity: 0,
        ...theme.applyStyles('dark', { opacity: 1 }),
      })}
    >
      <Box
        sx={{
          position: 'absolute',
          top: '-18vw',
          left: '-12vw',
          width: '52vw',
          height: '52vw',
          borderRadius: '50%',
          background: `radial-gradient(closest-side, ${primaryTint(0.16)}, transparent)`,
          filter: 'blur(40px)',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          bottom: '-22vw',
          right: '-14vw',
          width: '46vw',
          height: '46vw',
          borderRadius: '50%',
          background: `radial-gradient(closest-side, ${secondaryTint(0.12)}, transparent)`,
          filter: 'blur(40px)',
        }}
      />
    </Box>
  );
}
