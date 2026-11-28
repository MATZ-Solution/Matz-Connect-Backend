import type { NewEntryNoticeDto, Role } from '@matz/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../test/api-stub';
import { MERN } from '../../test/fixtures';
import { renderAppAt } from '../../test/render';
import { playNotificationSound } from '../../utils/notification-sound';

vi.mock('../../utils/notification-sound', () => ({ playNotificationSound: vi.fn() }));

const notice = (id: string, name: string, description: string): NewEntryNoticeDto => ({
  id,
  employee: { id: `person-${id}`, name },
  entryType: 'project_work',
  subject: 'Website',
  description,
  createdAt: new Date().toISOString(),
});

/** What the server has to tell, one answer per ask; the first ask is always empty. */
let answers: NewEntryNoticeDto[][] = [];

function stubFeed(role: Role) {
  return stubApi({ role, team: role === 'admin' ? null : MERN }, (request) => {
    if (request.path !== '/notifications/new-entries') return undefined;
    const entries = answers.shift() ?? [];
    return respond(200, { data: { entries, checkedAt: new Date().toISOString() } });
  });
}

const asksIn = (requests: { path: string }[]) =>
  requests.filter((request) => request.path === '/notifications/new-entries');

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const popups = () => screen.getByRole('status', { name: 'New log notifications' });
const cards = () => within(popups()).queryAllByRole('article');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.mocked(playNotificationSound).mockClear();
  answers = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openAs(role: Role) {
  const requests = stubFeed(role);
  renderAppAt('/profile');
  await screen.findByRole('heading', { level: 1 });
  await wait(100);
  return requests;
}

describe('pop-ups for newly logged work (DEC-069)', () => {
  it('shows who logged what, once, with one sound for the batch', async () => {
    const first = notice('1', 'Ali Raza', 'Built the form');
    const second = notice('2', 'Sana Malik', 'Planned the sprint');
    answers = [[], [first, second], [first, second]];
    await openAs('admin');
    expect(cards()).toHaveLength(0);

    await wait(20_000);

    expect(cards()).toHaveLength(2);
    expect(cards()[0]).toHaveTextContent('Ali Raza');
    expect(cards()[0]).toHaveTextContent('Project Work · Website');
    expect(cards()[0]).toHaveTextContent('Built the form');
    expect(playNotificationSound).toHaveBeenCalledTimes(1);
  });

  it('goes away by itself after a few seconds', async () => {
    answers = [[], [notice('1', 'Ali Raza', 'Built the form')]];
    await openAs('team_lead');
    await wait(20_000);
    expect(cards()).toHaveLength(1);

    await wait(7_000);
    // Then it fades out.
    await wait(600);

    expect(cards()).toHaveLength(0);
  });

  it('shows how long is left, and stops that clock while the mouse is on it', async () => {
    answers = [[], [notice('1', 'Ali Raza', 'Built the form')]];
    await openAs('admin');
    await wait(20_000);
    expect(within(cards()[0]!).getByTestId('time-left')).toBeInTheDocument();
    await wait(3_000);

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.hover(cards()[0]!);
    await wait(30_000);
    expect(cards()).toHaveLength(1);

    // Only what was left of its time runs after the mouse moves off, not a fresh start.
    await user.unhover(cards()[0]!);
    await wait(4_500);
    await wait(600);
    expect(cards()).toHaveLength(0);
  });

  it('can be closed', async () => {
    answers = [[], [notice('1', 'Ali Raza', 'Built the form')]];
    await openAs('admin');
    await wait(20_000);

    await userEvent.click(
      within(popups()).getByRole('button', { name: 'Close notification from Ali Raza' }),
    );
    await wait(600);

    expect(cards()).toHaveLength(0);
  });

  it('stacks no more than four, keeping the newest', async () => {
    answers = [[], ['1', '2', '3', '4', '5'].map((id) => notice(id, `Person ${id}`, 'Work'))];
    await openAs('admin');

    await wait(20_000);

    expect(cards()).toHaveLength(4);
    expect(popups()).not.toHaveTextContent('Person 1');
    expect(popups()).toHaveTextContent('Person 5');
  });

  it('asks nothing for an employee, who may not see colleagues', async () => {
    const requests = await openAs('employee');

    await wait(40_000);

    expect(asksIn(requests)).toHaveLength(0);
    expect(screen.queryByRole('status', { name: 'New log notifications' })).not.toBeInTheDocument();
  });
});
