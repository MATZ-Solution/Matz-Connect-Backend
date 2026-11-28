import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChoiceGroup } from './ChoiceField';

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
];

const row = () => screen.getByRole('radiogroup');
const arrows = () => ({
  left: screen.queryByTestId('scroll-left') !== null,
  right: screen.queryByTestId('scroll-right') !== null,
});

/** jsdom lays nothing out, so say how wide the row is and how far it has been scrolled. */
function scrollTo(scrollLeft: number) {
  Object.defineProperties(row(), {
    scrollWidth: { value: 500, configurable: true },
    clientWidth: { value: 300, configurable: true },
    scrollLeft: { value: scrollLeft, configurable: true },
  });
  fireEvent.scroll(row());
}

describe('a row of choices that scrolls sideways', () => {
  it('shows an arrow on each side that still hides something', () => {
    render(
      <ChoiceGroup
        label="Period"
        value="today"
        onChange={() => {}}
        choices={PERIODS}
        scrollOnPhone
      />,
    );

    scrollTo(0);
    expect(arrows()).toEqual({ left: false, right: true });

    scrollTo(100);
    expect(arrows()).toEqual({ left: true, right: true });

    scrollTo(200);
    expect(arrows()).toEqual({ left: true, right: false });
  });

  it('shows none on a row that wraps instead', () => {
    render(<ChoiceGroup label="Period" value="today" onChange={() => {}} choices={PERIODS} />);

    scrollTo(0);

    expect(arrows()).toEqual({ left: false, right: false });
  });
});
