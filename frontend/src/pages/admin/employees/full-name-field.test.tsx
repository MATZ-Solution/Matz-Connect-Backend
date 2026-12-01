import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi } from '../../../test/api-stub';
import { MERN } from '../../../test/fixtures';
import { renderAppAt } from '../../../test/render';

afterEach(() => {
  vi.unstubAllGlobals();
});

async function openAddEmployee() {
  stubApi({ role: 'admin' }, (request) => {
    if (request.path === '/employees') return respond(200, page([]));
    if (request.path === '/teams/options') return respond(200, { data: [MERN] });
    return undefined;
  });
  renderAppAt('/admin/employees');
  await userEvent.click(await screen.findByRole('button', { name: 'Add employee' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add employee' });
  return within(dialog).getByLabelText<HTMLInputElement>('Full name');
}

describe('the Full name box (DEC-071)', () => {
  it('does not take numbers or symbols, typed or pasted', async () => {
    const box = await openAddEmployee();

    await userEvent.type(box, "Ali2 O'Neil-Khan_#9!");
    expect(box).toHaveValue("Ali O'Neil-Khan");

    await userEvent.clear(box);
    await userEvent.click(box);
    await userEvent.paste('Sara (HR) Malik 007');
    expect(box).toHaveValue('Sara HR Malik ');
  });

  it('says why in red when something is refused, until the next letter', async () => {
    const box = await openAddEmployee();
    const complaint = () => screen.queryByText('Numbers and symbols are not allowed');
    await userEvent.type(box, 'Ali');
    expect(complaint()).not.toBeInTheDocument();

    await userEvent.type(box, '2');

    expect(complaint()).toBeInTheDocument();
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAccessibleDescription('Numbers and symbols are not allowed');

    await userEvent.type(box, 'a');
    expect(complaint()).not.toBeInTheDocument();
    expect(box).toHaveAttribute('aria-invalid', 'false');

    // It also goes when the box is left: what is in it by then is fine.
    await userEvent.type(box, '#');
    await userEvent.tab();
    expect(complaint()).not.toBeInTheDocument();
  });

  it('keeps the cursor in place when a refused character is typed mid-name', async () => {
    const box = await openAddEmployee();
    await userEvent.type(box, 'AliKhan');
    box.setSelectionRange(3, 3);

    await userEvent.type(box, '5 ', { initialSelectionStart: 3, initialSelectionEnd: 3 });

    expect(box).toHaveValue('Ali Khan');
    expect(box.selectionStart).toBe(4);
  });
});
