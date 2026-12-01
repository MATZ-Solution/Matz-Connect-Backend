import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PasswordRules } from './PasswordRules';

const states = (password: string) => {
  const view = render(<PasswordRules password={password} />);
  const items = within(screen.getByRole('list', { name: 'Your password needs' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
  view.unmount();
  return items;
};

describe('the password checklist (DEC-076)', () => {
  it('lists everything a new password needs before anything is typed', () => {
    expect(states('')).toEqual([
      'At least 8 characters, still needed',
      'A letter, still needed',
      'A number, still needed',
      'A symbol, such as ! @ # ?, still needed',
    ]);
  });

  it('ticks each one off as it is met', () => {
    expect(states('abc1')).toEqual([
      'At least 8 characters, still needed',
      'A letter, done',
      'A number, done',
      'A symbol, such as ! @ # ?, still needed',
    ]);
    expect(states('abc1234!').every((item) => item.endsWith(', done'))).toBe(true);
  });
});
