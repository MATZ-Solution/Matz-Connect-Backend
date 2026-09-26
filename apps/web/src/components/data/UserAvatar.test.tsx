import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UserAvatar, initials } from './UserAvatar';

describe('initials', () => {
  it.each([
    ['Sana Malik', 'SM'],
    ['ahmed raza', 'AR'],
    ['Madonna', 'M'],
    ['Mary Jane Watson', 'MJ'],
    ['  Bilal   Ahmed ', 'BA'],
    ['', ''],
  ])('takes up to two capital letters from "%s": %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe('UserAvatar', () => {
  it('shows the initials, and stays out of the way of screen readers, which get the name beside it', () => {
    const { container } = render(<UserAvatar name="Sana Malik" />);

    expect(screen.getByText('SM')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});
