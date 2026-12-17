import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm, useWatch } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { DateOfBirthField, yearChoices } from './DateOfBirthField';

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
const box = (name: string) => screen.getByRole('combobox', { name });

async function pick(name: string, option: string) {
  await userEvent.click(box(name));
  await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: option }));
}

describe('date of birth as Day, Month and Year (DEC-082)', () => {
  it('offers only years from 16 years ago back to 1940, newest first', () => {
    const years = yearChoices(2026);

    expect(years[0]).toBe(2010);
    expect(years.at(-1)).toBe(1940);
    expect(years).not.toContain(2011);
  });

  it('puts the three choices together as one date', async () => {
    render(<Harness />);

    await pick('Day', '23');
    await pick('Month', 'April');
    await pick('Year', '1995');

    expect(held()).toBe('1995-04-23');
  });

  it('shows a date it already has', () => {
    render(<Harness start="1988-11-05" />);

    expect(box('Day')).toHaveTextContent('5');
    expect(box('Month')).toHaveTextContent('November');
    expect(box('Year')).toHaveTextContent('1988');
  });

  it('holds nothing while it is left empty, as it is optional', () => {
    render(<Harness />);

    expect(held()).toBe('');
  });

  it('keeps a half-chosen date as not valid, so it is never saved by mistake', async () => {
    render(<Harness />);

    await pick('Day', '23');

    expect(held()).not.toBe('');
    expect(held()).not.toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
