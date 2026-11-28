import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { FormTextField } from './fields';

function Field({ type }: { type: 'time' | 'date' | 'email' | 'text' }) {
  const { control } = useForm<{ value: string }>({ defaultValues: { value: '' } });
  return <FormTextField control={control} name="value" label="Value" type={type} />;
}

const input = (container: HTMLElement) => container.querySelector('input') as HTMLInputElement;

describe('a clear icon on the right of each kind of input (DEC-043)', () => {
  it.each([
    ['time', 'Open clock', 'AccessTimeRoundedIcon'],
    ['date', 'Open calendar', 'CalendarTodayRoundedIcon'],
  ] as const)('gives a %s field its icon, which opens the picker', async (type, name, icon) => {
    const { container } = render(<Field type={type} />);
    const showPicker = vi.fn();
    input(container).showPicker = showPicker;

    const button = screen.getByRole('button', { name });
    expect(button.querySelector(`[data-testid="${icon}"]`)).not.toBeNull();
    await userEvent.click(button);

    expect(showPicker).toHaveBeenCalledOnce();
  });

  it('still lets the field be used where the browser has no picker to open', async () => {
    const { container } = render(<Field type="time" />);
    input(container).showPicker = () => {
      throw new Error('not supported');
    };

    await userEvent.click(screen.getByRole('button', { name: 'Open clock' }));

    expect(input(container)).toHaveFocus();
  });

  it('shows an envelope on an email field, with nothing to press', () => {
    const { container } = render(<Field type="email" />);

    expect(container.querySelector('[data-testid="MailOutlineRoundedIcon"]')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('adds nothing to a plain text field', () => {
    const { container } = render(<Field type="text" />);

    expect(container.querySelector('svg')).toBeNull();
  });
});
