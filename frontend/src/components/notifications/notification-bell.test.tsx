import type { NewEntryNoticeDto, Role } from '@matz/shared';
import { act, cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { respond, stubApi } from '../../test/api-stub';
import { MERN } from '../../test/fixtures';
import { renderAppAt } from '../../test/render';

vi.mock('../../utils/notification-sound', () => ({ playNotificationSound: vi.fn() }));

const notice = (id: number, name: string, description: string): NewEntryNoticeDto => ({
  id: `${id}`,
  employee: { id: `person-${id}`, name },
  entryType: 'project_work',
  subject: 'Website',
  description,
  createdAt: new Date(Date.UTC(2026, 11, 1, 4, id)).toISOString(),
});

const ALI = notice(1, 'Ali Raza', 'Built the form');
const SANA = notice(2, 'Sana Malik', 'Planned');
const OMAR = notice(3, 'Omar Ali', 'Tested');

/** What the server says has been logged today, oldest first. */
let today: NewEntryNoticeDto[] = [];
/** How many were logged in all, when that is more than the list holds. */
let totalToday: number | null = null;
/** What the pop-up feed has to tell, one answer per ask. */
let arrivals: NewEntryNoticeDto[][] = [];

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const bell = () => screen.getByRole('button', { name: /^Notifications/ });
const ringing = () => bell().getAttribute('data-ringing');
const list = () => screen.getByRole('dialog', { name: 'Notifications' });
const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

async function lookAndClose() {
  await user().click(bell());
  await user().keyboard('{Escape}');
  await wait(500);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.clear();
  today = [];
  totalToday = null;
  arrivals = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openAs(role: Role) {
  const requests = stubApi({ role, team: role === 'admin' ? null : MERN }, (request) => {
    if (request.path === '/notifications/today') {
      return respond(200, { data: { entries: today, total: totalToday ?? today.length } });
    }
    if (request.path !== '/notifications/new-entries') return undefined;
    const entries = arrivals.shift() ?? [];
    return respond(200, { data: { entries, checkedAt: new Date().toISOString() } });
  });
  renderAppAt('/profile');
  await screen.findByRole('heading', { level: 1 });
  await wait(100);
  return requests;
}

describe('the notification bell (DEC-072)', () => {
  it.each(['admin', 'team_lead'] as const)(
    'is quiet for a %s when nothing is logged',
    async (role) => {
      await openAs(role);

      expect(bell()).toHaveAccessibleName('Notifications');
      expect(ringing()).toBe('false');
    },
  );

  it('is not there for an employee, and asks nothing', async () => {
    const requests = await openAs('employee');

    expect(screen.queryByRole('button', { name: /^Notifications/ })).not.toBeInTheDocument();
    expect(requests.filter((request) => request.path.startsWith('/notifications'))).toHaveLength(0);
  });

  it('counts what was logged today before the app was opened', async () => {
    today = [ALI, SANA];
    await openAs('admin');

    expect(bell()).toHaveAccessibleName('Notifications, 2 new');
    expect(bell()).toHaveTextContent('2');
    expect(ringing()).toBe('true');
  });

  it('lists them newest first, goes quiet once opened, and keeps them listed', async () => {
    today = [ALI, SANA];
    await openAs('admin');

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

    await user().click(bell());
    expect(within(list()).getAllByRole('listitem')).toHaveLength(2);
  });

  it('remembers what was seen after a reload, and counts only what came since', async () => {
    today = [ALI, SANA];
    await openAs('admin');
    await lookAndClose();
    cleanup();

    today = [ALI, SANA, OMAR];
    await openAs('admin');

    expect(bell()).toHaveAccessibleName('Notifications, 1 new');
  });

  it('picks up a log as soon as it arrives', async () => {
    await openAs('admin');
    today = [ALI];
    arrivals = [[ALI]];

    await wait(20_000);

    expect(bell()).toHaveAccessibleName('Notifications, 1 new');
  });

  it('counts nothing that arrives while the list is open', async () => {
    await openAs('admin');
    await user().click(bell());
    expect(list()).toHaveTextContent('No one has logged yet today');

    today = [ALI];
    arrivals = [[ALI]];
    await wait(20_000);
    expect(list()).toHaveTextContent('Ali Raza');
    await user().keyboard('{Escape}');
    await wait(500);

    expect(ringing()).toBe('false');
  });

  it('drops yesterday’s once the day turns over', async () => {
    today = [ALI];
    await openAs('admin');

    today = [];
    await wait(61_000);

    expect(bell()).toHaveAccessibleName('Notifications');
    await user().click(bell());
    expect(list()).toHaveTextContent('No one has logged yet today');
  });

  it('shows at most 9+ on the badge', async () => {
    today = Array.from({ length: 12 }, (_, i) => notice(i, `Person ${i}`, 'Work'));
    await openAs('admin');

    expect(bell()).toHaveTextContent('9+');
    expect(bell()).toHaveAccessibleName('Notifications, 12 new');
  });

  it('lists a whole busy day, every one of them', async () => {
    today = Array.from({ length: 100 }, (_, i) => notice(i, `Person ${i}`, `Work ${i}`));
    await openAs('admin');

    await user().click(bell());

    expect(within(list()).getAllByRole('listitem')).toHaveLength(100);
    expect(list()).not.toHaveTextContent(/Showing the newest/);
  });

  it('says how many there were when the day is bigger than the list', async () => {
    today = Array.from({ length: 100 }, (_, i) => notice(i, `Person ${i}`, `Work ${i}`));
    totalToday = 130;
    await openAs('admin');

    await user().click(bell());

    expect(list()).toHaveTextContent('Showing the newest 100 of 130 today');
  });
});
