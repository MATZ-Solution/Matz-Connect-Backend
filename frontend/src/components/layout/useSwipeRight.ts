import { useEffect, useRef } from 'react';

/** How far a finger travels before it counts as a swipe. */
const MIN_DISTANCE = 60;
/** And how level it stays: more up or down than this is scrolling. */
const MAX_SLOPE = 0.6;
/** Places where a sideways drag already means something else. */
const TAKEN =
  'input, textarea, select, [contenteditable="true"], [role="slider"], [role="dialog"], .MuiModal-root';

/** Pinched in: a finger dragged sideways is moving around the page. */
const zoomedIn = () => (window.visualViewport?.scale ?? 1) > 1.01;

function belongsElsewhere(target: EventTarget | null): boolean {
  if (!(target instanceof Element) || target.closest(TAKEN)) return true;
  // A wide table or tab row that is scrolled along takes the swipe to scroll back.
  for (let element: Element | null = target; element; element = element.parentElement) {
    if (element.scrollLeft > 0) return true;
  }
  return false;
}

/**
 * Calls `onSwipe` for a one-finger swipe from left to right, started anywhere on the page (DEC-074).
 * It does not have to start at the screen's edge, where phones keep their own "back" gesture.
 */
export function useSwipeRight(onSwipe: () => void, enabled: boolean): void {
  const latest = useRef(onSwipe);
  useEffect(() => {
    latest.current = onSwipe;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    let start: { x: number; y: number } | null = null;

    const begin = (event: TouchEvent) => {
      const touch = event.touches[0];
      start =
        touch && event.touches.length === 1 && !zoomedIn() && !belongsElsewhere(event.target)
          ? { x: touch.clientX, y: touch.clientY }
          : null;
    };
    const end = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      if (start && touch) {
        const across = touch.clientX - start.x;
        const down = Math.abs(touch.clientY - start.y);
        if (across >= MIN_DISTANCE && down <= across * MAX_SLOPE) latest.current();
      }
      start = null;
    };
    const cancel = () => {
      start = null;
    };

    const passive = { passive: true } as const;
    document.addEventListener('touchstart', begin, passive);
    document.addEventListener('touchend', end, passive);
    document.addEventListener('touchcancel', cancel, passive);
    return () => {
      document.removeEventListener('touchstart', begin);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', cancel);
    };
  }, [enabled]);
}
