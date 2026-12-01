import type { NewEntryNoticeDto, Role } from '@matz/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../test/api-stub';
import { MERN } from '../../test/fixtures';
import { renderAppAt } from '../../test/render';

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

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const bell = () => screen.getByRole('button', { name: /^Notifications/ });
const ringing = () => bell().getAttribute('data-ringing');
const list = () => screen.getByRole('dialog', { name: 'Notifications' });
const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  answers = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openAs(role: Role) {
  stubApi({ role, team: role === 'admin' ? null : MERN }, (request) => {
    if (request.path !== '/notifications/new-entries') return undefined;
    const entries = answers.shift() ?? [];
    return respond(200, { data: { entries, checkedAt: new Date().toISOString() } });
  });
  renderAppAt('/profile');
  await screen.findByRole('heading', { level: 1 });
  await wait(100);
}

describe('the notification bell (DEC-072)', () => {
  it.each(['admin', 'team_lead'] as const)('is quiet for a %s with nothing new', async (role) => {
    await openAs(role);

    expect(bell()).toHaveAccessibleName('Notifications');
    expect(ringing()).toBe('false');
  });

  it('is not there for an employee', async () => {
    await openAs('employee');

    expect(screen.queryByRole('button', { name: /^Notifications/ })).not.toBeInTheDocument();
  });

  it('rings and counts what has not been seen, adding up over time', async () => {
    answers = [[], [notice('1', 'Ali Raza', 'Built the form')]];
    await openAs('admin');

    await wait(20_000);
    expect(bell()).toHaveAccessibleName('Notifications, 1 new');
    expect(bell()).toHaveTextContent('1');
    expect(ringing()).toBe('true');

    answers = [[notice('2', 'Sana Malik', 'Planned'), notice('3', 'Omar Ali', 'Tested')]];
    await wait(20_000);

    expect(bell()).toHaveAccessibleName('Notifications, 3 new');
    expect(bell()).toHaveTextContent('3');
  });

  it('lists them newest first and goes quiet once opened', async () => {
    answers = [
      [],
      [notice('1', 'Ali Raza', 'Built the form'), notice('2', 'Sana Malik', 'Planned')],
    ];
    await openAs('admin');
    await wait(20_000);

    await user().click(bell());

    const items = within(list()).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Sana Malik');
    expect(items[1]).toHaveTextContent('Ali Raza');
    expect(items[1]).toHaveTextContent('Built the form');
    expect(items[1]).toHaveTextContent('Project Work · Website');

    await user().keyboard('{Escape}');
    await wait(500);

    expect(bell()).toHaveAccessibleName('Notifications');
    expect(ringing()).toBe('false');
  });

  it('counts nothing that arrives while the list is open', async () => {
    await openAs('admin');
    await user().click(bell());
    expect(list()).toHaveTextContent('No new logs yet');

    answers = [[notice('1', 'Ali Raza', 'Built the form')]];
    await wait(20_000);
    expect(list()).toHaveTextContent('Ali Raza');
    await user().keyboard('{Escape}');
    await wait(500);

    expect(ringing()).toBe('false');
  });

  it('shows at most 9+ on the badge', async () => {
    answers = [[], Array.from({ length: 12 }, (_, i) => notice(`${i}`, `Person ${i}`, 'Work'))];
    await openAs('admin');

    await wait(20_000);

    expect(bell()).toHaveTextContent('9+');
    expect(bell()).toHaveAccessibleName('Notifications, 12 new');
  });
});
