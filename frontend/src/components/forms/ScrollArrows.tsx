import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import Box from '@mui/material/Box';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

type Side = 'left' | 'right';

/** How much of the visible row one tap on an arrow moves. */
const STEP = 0.7;

/**
 * Small arrows over a row that scrolls sideways on a phone, one for each side that still hides
 * something (DEC-055). The row is the only child. Tapping an arrow scrolls it; keyboards and
 * screen readers skip the arrows, as the choices are already all reachable there.
 */
export function ScrollArrows({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const row = frame.current?.firstElementChild;
    if (!row) return;
    const left = row.scrollLeft > 1;
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
    setHidden((now) => (now.left === left && now.right === right ? now : { left, right }));
  }, []);

  // A resize observer also reports once as soon as it starts, which is the first measurement.
  useEffect(() => {
    const row = frame.current?.firstElementChild;
    if (!row) return;
    const observer = new ResizeObserver(measure);
    for (const element of [row, ...row.children]) observer.observe(element);
    return () => observer.disconnect();
  }, [measure]);

  const scroll = (side: Side) => {
    const row = frame.current?.firstElementChild;
    row?.scrollBy({ left: (side === 'left' ? -STEP : STEP) * row.clientWidth, behavior: 'smooth' });
  };

  const arrow = (side: Side) => (
    <Box
      component="button"
      type="button"
      tabIndex={-1}
      aria-hidden
      data-testid={`scroll-${side}`}
      onClick={() => scroll(side)}
      sx={{
        display: { xs: 'grid', sm: 'none' },
        placeItems: 'center',
        position: 'absolute',
        top: '50%',
        [side]: -4,
        transform: 'translateY(-50%)',
        // Above the radio inputs that cover each choice.
        zIndex: 2,
        width: 18,
        height: 18,
        p: 0,
        border: 0,
        borderRadius: '50%',
        bgcolor: 'background.paper',
        color: 'text.secondary',
        boxShadow: 1,
        cursor: 'pointer',
        // Easier to hit with a finger than it looks.
        '&::after': { content: '""', position: 'absolute', inset: -8 },
      }}
    >
      {side === 'left' ? (
        <ChevronLeftRounded sx={{ fontSize: 15 }} />
      ) : (
        <ChevronRightRounded sx={{ fontSize: 15 }} />
      )}
    </Box>
  );

  return (
    // Scroll events do not bubble, so they are caught on the way down.
    <Box ref={frame} onScrollCapture={measure} sx={{ position: 'relative', minWidth: 0 }}>
      {children}
      {hidden.left && arrow('left')}
      {hidden.right && arrow('right')}
    </Box>
  );
}
