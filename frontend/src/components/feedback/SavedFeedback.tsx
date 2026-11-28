import Box from '@mui/material/Box';
import { keyframes } from '@mui/material/styles';
import { useEffect } from 'react';

/** Long enough to be seen, short enough not to be waited for. */
const SHOW_MS = 1600;
/** A short buzz on phones that can; the tick is felt as well as seen. */
const BUZZ_MS = 18;
/** The length of the tick's two strokes, for drawing it in. */
const TICK_LENGTH = 26;
const SIZE = 68;

const riseAndLeave = keyframes`
  0% { opacity: 0; transform: translateY(32px) scale(0.6); }
  16% { opacity: 1; transform: translateY(-8px) scale(1.08); }
  26%, 80% { opacity: 1; transform: translateY(0) scale(1); }
  100% { opacity: 0; transform: translateY(16px) scale(0.9); }
`;
const draw = keyframes`
  from { stroke-dashoffset: ${TICK_LENGTH}; }
  to { stroke-dashoffset: 0; }
`;
const ripple = keyframes`
  from { opacity: 0.55; transform: scale(1); }
  to { opacity: 0; transform: scale(1.9); }
`;

/**
 * A phone's answer to a saved entry (DEC-064): a tick springs up near the thumb, with a buzz.
 * Decoration only, so whoever shows it also says the save in words for screen readers. With
 * reduced motion the tick simply shows.
 */
export function SavedFeedback({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  useEffect(() => {
    // Not every browser can, and iPhones cannot.
    if ('vibrate' in navigator) navigator.vibrate(BUZZ_MS);
  }, []);

  return (
    <Box
      aria-hidden
      data-testid="saved-feedback"
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 'snackbar',
        display: 'grid',
        justifyItems: 'center',
        alignContent: 'end',
        pb: 13,
        pointerEvents: 'none',
      }}
    >
      <Box
        sx={{
          position: 'relative',
          width: SIZE,
          height: SIZE,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'success.main',
          color: 'success.contrastText',
          boxShadow: 8,
          '@media (prefers-reduced-motion: no-preference)': {
            animation: `${riseAndLeave} ${SHOW_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1) both`,
            '&::after': {
              content: '""',
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              border: '3px solid',
              borderColor: 'success.main',
              animation: `${ripple} 700ms ease-out 220ms both`,
            },
            '& path': {
              strokeDasharray: TICK_LENGTH,
              animation: `${draw} 380ms ease-out 160ms both`,
            },
          },
        }}
      >
        <svg width={SIZE * 0.55} height={SIZE * 0.55} viewBox="0 0 24 24" fill="none">
          <path
            d="M4.5 12.5l5 5L19.5 7"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </Box>
    </Box>
  );
}
