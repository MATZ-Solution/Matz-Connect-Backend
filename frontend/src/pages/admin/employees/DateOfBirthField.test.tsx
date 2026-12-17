import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm, useWatch } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { DateOfBirthField, dateOfBirthValue, formatDateOfBirthInput } from './DateOfBirthField';

function Harness({ start = '' }: { start?: string }) {
  const { control } = useForm<{ dateOfBirth: string }>({ defaultValues: { dateOfBirth: start } });
  const value = useWatch({ control, name: 'dateOfBirth' });
  return (
    <>
      <DateOfBirthField control={control} name="dateOfBirth" />
      <span data-testid="held">{value}</span>
    </>
  );
}

const held = () => screen.getByTestId('held').textContent;
const box = () => screen.getByRole('textbox', { name: /Date of birth/ });

describe('date of birth in one box (DEC-088)', () => {
  it.each([
    ['23041995', '23/04/1995'],
    ['2304', '23/04'],
    ['23/041', '23/04/1'],
    ['23/04/1995', '23/04/1995'],
    ['1/4/1995', '01/04/1995'],
    ['1995-04-23', '23/04/1995'],
    ['23 04 1995 9', '23/04/1995'],
    ['ab23cd', '23'],
  ])('writes %s as %s', (typed, shown) => {
    expect(formatDateOfBirthInput(typed)).toBe(shown);
  });

  it('holds YYYY-MM-DD only once the date is whole', () => {
    expect(dateOfBirthValue('23/04/1995')).toBe('1995-04-23');
    expect(dateOfBirthValue('23/04')).toBe('23/04');
  });

  it('puts the slashes in as the digits are typed', async () => {
    render(<Harness />);

    await userEvent.type(box(), '23041995');

    expect(box()).toHaveValue('23/04/1995');
    expect(held()).toBe('1995-04-23');
  });

  it('shows a date it already has, and opens the number keyboard on phones', () => {
    render(<Harness start="1988-11-05" />);

    expect(box()).toHaveValue('05/11/1988');
    expect(box()).toHaveAttribute('inputmode', 'numeric');
    expect(box()).not.toBeRequired();
  });

  it('holds nothing while it is left empty, as it is optional', () => {
    render(<Harness />);

    expect(held()).toBe('');
  });

  it('keeps a half-typed date as not valid, so it is never saved by mistake', async () => {
    render(<Harness />);

    await userEvent.type(box(), '2304');

    expect(held()).not.toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
