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

  it('keeps the cursor in place when a refused character is typed mid-name', async () => {
    const box = await openAddEmployee();
    await userEvent.type(box, 'AliKhan');
    box.setSelectionRange(3, 3);

    await userEvent.type(box, '5 ', { initialSelectionStart: 3, initialSelectionEnd: 3 });

    expect(box).toHaveValue('Ali Khan');
    expect(box.selectionStart).toBe(4);
  });
});
