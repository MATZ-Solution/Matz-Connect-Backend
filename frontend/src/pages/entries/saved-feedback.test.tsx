import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../test/api-stub';
import { MERN } from '../../test/fixtures';
import { stubPhone } from '../../test/phone';
import { renderAppAt } from '../../test/render';
import { playChime, primeChime } from '../../utils/chime';

vi.mock('../../utils/chime', () => ({ primeChime: vi.fn(), playChime: vi.fn() }));

let warnings: { code: string; message: string }[] = [];

beforeEach(() => {
  warnings = [];
  vi.mocked(primeChime).mockClear();
  vi.mocked(playChime).mockClear();
  stubApi({ role: 'employee', team: MERN }, (request) => {
    if (request.path === '/me/entry-options') {
      return respond(200, { data: { projects: [], skills: [] } });
    }
    if (request.path === '/me/entries' && request.method === 'POST') {
      return respond(201, {
        data: { id: 'e1', minutes: 30, hours: 0.5, editable: true },
        meta: { dayTotalHours: 0.5, warnings },
      });
    }
    return undefined;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function openForm() {
  renderAppAt('/entries/new');
  await screen.findByRole('group', { name: 'Entry details' });
}

async function saveMeeting() {
  const types = await screen.findByRole('radiogroup', { name: 'Entry type' });
  await userEvent.click(within(types).getByRole('radio', { name: 'Meeting' }));
  await userEvent.type(screen.getByLabelText('Description'), 'Stand-up');
  fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '09:00' } });
  fireEvent.change(screen.getByLabelText('End time'), { target: { value: '09:30' } });
  await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));
}

describe('feedback when an entry is logged (DEC-064)', () => {
  it('says so in the green message on a computer, with the chime and no tick', async () => {
    await openForm();

    await saveMeeting();

    expect(await screen.findByRole('alert')).toHaveTextContent('Entry saved: 30m.');
    expect(screen.queryByTestId('saved-feedback')).not.toBeInTheDocument();
    expect(playChime).toHaveBeenCalledTimes(1);
    // Browsers only allow sound that a tap or key press started, so it is readied on save.
    expect(primeChime).toHaveBeenCalled();
  });

  it('shows the tick alone on a phone, still telling screen readers', async () => {
    stubPhone();
    await openForm();

    await saveMeeting();

    expect(await screen.findByTestId('saved-feedback')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Entry saved: 30m.')).toBeInTheDocument();
    expect(playChime).toHaveBeenCalledTimes(1);
  });

  it('still puts a warning into words on a phone', async () => {
    stubPhone();
    warnings = [{ code: 'DAY_OVER_LIMIT', message: 'That day is now over 12 hours.' }];
    await openForm();

    await saveMeeting();

    expect(await screen.findByRole('alert')).toHaveTextContent('That day is now over 12 hours.');
    expect(screen.getByTestId('saved-feedback')).toBeInTheDocument();
  });

  it('stays quiet when nothing is saved', async () => {
    stubPhone();
    await openForm();

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findAllByText('Required')).not.toHaveLength(0);
    expect(screen.queryByTestId('saved-feedback')).not.toBeInTheDocument();
    expect(playChime).not.toHaveBeenCalled();
  });
});
