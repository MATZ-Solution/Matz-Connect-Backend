import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { stubApi } from '../../test/api-stub';
import { renderAppAt } from '../../test/render';

beforeAll(async () => {
  await import('./SetPasswordPage');
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

async function openInvitation() {
  stubApi(null);
  renderAppAt('/welcome#token=invitation-token');
  return screen.findByLabelText('New password');
}

describe('choosing a password (DEC-076)', () => {
  it('shows nothing until something is typed, and no checklist at all', async () => {
    const box = await openInvitation();

    expect(box).not.toBeInvalid();
    expect(screen.queryByRole('list', { name: /password needs/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Needs /)).not.toBeInTheDocument();
  });

  it('says in red, as it is typed, only what is still missing', async () => {
    const box = await openInvitation();

    await userEvent.type(box, 'abc1');

    expect(await screen.findByText('Needs 8 or more characters and a symbol')).toBeVisible();
    expect(box).toBeInvalid();
  });

  it('goes quiet once the password has everything', async () => {
    const box = await openInvitation();

    await userEvent.type(box, 'abc1234!');

    await vi.waitFor(() => expect(screen.queryByText(/Needs /)).not.toBeInTheDocument());
    expect(box).not.toBeInvalid();
  });
});
