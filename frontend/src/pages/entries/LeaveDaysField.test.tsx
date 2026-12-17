import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm, useWatch } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { LeaveDaysField } from './LeaveDaysField';

function Harness({ start = '' }: { start?: string | number }) {
  const { control } = useForm<{ days: string | number }>({ defaultValues: { days: start } });
  const value = useWatch({ control, name: 'days' });
  return (
    <>
      <LeaveDaysField control={control} name="days" />
      {/* What the form holds, as the number it sends. */}
      <span data-testid="held">{JSON.stringify(value)}</span>
    </>
  );
}

const held = () => JSON.parse(screen.getByTestId('held').textContent ?? 'null') as unknown;

const more = () => screen.getByRole('button', { name: 'One day more' });
const fewer = () => screen.getByRole('button', { name: 'One day fewer' });
const shown = () => screen.getByRole('status');

describe('choosing days of leave with arrows (DEC-083)', () => {
  it('starts at 1 day, and the form holds 1', () => {
    render(<Harness />);

    expect(shown()).toHaveTextContent('1 day');
    expect(held()).toBe(1);
    expect(fewer()).toBeDisabled();
  });

  it('adds a day with the right arrow and takes one away with the left', async () => {
    render(<Harness />);

    await userEvent.click(more());
    await userEvent.click(more());
    expect(shown()).toHaveTextContent('3 days');
    expect(held()).toBe(3);

    await userEvent.click(fewer());
    expect(shown()).toHaveTextContent('2 days');
    expect(held()).toBe(2);
  });

  it('stops at 30 days', async () => {
    render(<Harness start={29} />);

    await userEvent.click(more());
    expect(shown()).toHaveTextContent('30 days');
    expect(more()).toBeDisabled();
  });

  it('never goes below 1 day', async () => {
    render(<Harness start={2} />);

    await userEvent.click(fewer());
    expect(shown()).toHaveTextContent('1 day');
    expect(fewer()).toBeDisabled();
  });

  it('works from the keyboard with the arrow keys', async () => {
    render(<Harness />);

    more().focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}');

    expect(held()).toBe(2);
  });
});
