import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSwipeRight } from './useSwipeRight';

function Harness({ onSwipe, enabled = true }: { onSwipe: () => void; enabled?: boolean }) {
  useSwipeRight(onSwipe, enabled);
  return (
    <>
      <p>Page text</p>
      <input aria-label="Notes" />
      <div style={{ overflowX: 'auto' }} data-testid="scroller">
        <span>Wide table</span>
      </div>
      <div role="dialog">
        <span>In a pop-up</span>
      </div>
    </>
  );
}

type Point = [x: number, y: number];

function swipe(element: Element, from: Point, to: Point, fingers = 1) {
  const touch = ([clientX, clientY]: Point) => ({ clientX, clientY });
  const touches = Array.from({ length: fingers }, () => touch(from));
  fireEvent.touchStart(element, { touches, changedTouches: touches });
  fireEvent.touchEnd(element, { touches: [], changedTouches: [touch(to)] });
}

const setUp = (enabled = true) => {
  const onSwipe = vi.fn();
  render(<Harness onSwipe={onSwipe} enabled={enabled} />);
  return onSwipe;
};

/** jsdom lays nothing out, so the sizes of a scrolling box are given by hand. */
function widen(element: HTMLElement, scrollLeft: number) {
  Object.defineProperties(element, {
    scrollWidth: { value: 900 },
    clientWidth: { value: 300 },
    scrollLeft: { value: scrollLeft },
  });
}

describe('swiping from left to right', () => {
  it('counts a mostly sideways swipe started anywhere on the page', () => {
    const onSwipe = setUp();

    swipe(screen.getByText('Page text'), [140, 300], [240, 320]);

    expect(onSwipe).toHaveBeenCalledTimes(1);
  });

  it.each<[string, Point, Point]>([
    ['a short one', [100, 300], [130, 300]],
    ['one going right to left', [250, 300], [100, 300]],
    ['a scroll down the page', [100, 100], [180, 400]],
    ['a diagonal drag', [100, 100], [200, 190]],
  ])('ignores %s', (_name, from, to) => {
    const onSwipe = setUp();

    swipe(screen.getByText('Page text'), from, to);

    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('ignores two fingers, which pinch to zoom', () => {
    const onSwipe = setUp();

    swipe(screen.getByText('Page text'), [100, 300], [220, 300], 2);

    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('leaves a swipe in a text box or a pop-up alone', () => {
    const onSwipe = setUp();

    swipe(screen.getByRole('textbox', { name: 'Notes' }), [100, 300], [220, 300]);
    swipe(screen.getByText('In a pop-up'), [100, 300], [220, 300]);

    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('leaves a swipe to a table that can still scroll back', () => {
    const onSwipe = setUp();
    widen(screen.getByTestId('scroller'), 120);

    swipe(screen.getByText('Wide table'), [100, 300], [220, 300]);

    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('takes it once that table is at its left edge', () => {
    const onSwipe = setUp();
    widen(screen.getByTestId('scroller'), 0);

    swipe(screen.getByText('Wide table'), [100, 300], [220, 300]);

    expect(onSwipe).toHaveBeenCalledTimes(1);
  });

  it('leaves panning a zoomed-in page alone', () => {
    const onSwipe = setUp();
    vi.stubGlobal('visualViewport', { scale: 2 });

    swipe(screen.getByText('Page text'), [100, 300], [220, 300]);

    expect(onSwipe).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('does nothing while switched off', () => {
    const onSwipe = setUp(false);

    swipe(screen.getByText('Page text'), [100, 300], [220, 300]);

    expect(onSwipe).not.toHaveBeenCalled();
  });
});
