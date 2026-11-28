import { todayIn, type LogEntryDto } from '@matz/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, respond, stubApi, TEST_TIMEZONE } from '../../test/api-stub';
import { MERN, entryFixture } from '../../test/fixtures';
import { stubPhone } from '../../test/phone';
import { renderAppAt } from '../../test/render';

const today = todayIn(TEST_TIMEZONE);
const todaysEntries: LogEntryDto[] = [
  { ...entryFixture, id: '64b7f0c2a1b2c3d4e5f60a01', date: today, minutes: 90, hours: 1.5 },
  {
    ...entryFixture,
    id: '64b7f0c2a1b2c3d4e5f60a02',
    date: today,
    entryType: 'meeting',
    project: null,
    description: 'Stand-up',
    startTime: '11:00',
    endTime: '12:15',
    minutes: 75,
    hours: 1.25,
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubToday() {
  return stubApi({ role: 'employee', name: 'Ayesha Khan', team: MERN }, (request) => {
    if (request.path === '/me/entries') return respond(200, page(todaysEntries));
    if (request.path === '/me/entry-options') {
      return respond(200, { data: { projects: [], skills: [] } });
    }
    return undefined;
  });
}

describe('Home / Today (EMP05)', () => {
  it("lists today's entries, in the company timezone, with a running total of their hours", async () => {
    const requests = stubToday();

    renderAppAt('/');

    const list = await screen.findByRole('list', { name: "Today's entries" });
    expect(within(list).getByText('09:00–10:30')).toBeInTheDocument();
    expect(within(list).getByText('11:00–12:15')).toBeInTheDocument();
    expect(screen.getByText('Logged today').parentElement).toHaveTextContent('2h 45m');
    // The week's figures are a second request, so look for the one for today alone.
    const ranges = requests
      .filter((request) => request.path === '/me/entries')
      .map((request) => [request.query.get('from'), request.query.get('to')]);
    expect(ranges).toContainEqual([today, today]);
  });

  it('sums up this week under today (DEC-046)', async () => {
    stubToday();

    renderAppAt('/');

    const week = await screen.findByRole('region', { name: 'This week' });
    expect(week).toHaveTextContent('2h 45m in 2 entries');
    expect(within(week).getByText('Monday')).toBeInTheDocument();
  });

  it('sums the day up in one strip on a phone, leaving logging to the floating button (DEC-049)', async () => {
    stubPhone();
    stubToday();

    renderAppAt('/');

    // The labels show before the figures, so wait for the day's entries first.
    await screen.findByRole('list', { name: "Today's entries" });
    expect(screen.getByText('Logged').parentElement).toHaveTextContent('2h 45m');
    expect(screen.getByText('Next from').parentElement).toHaveTextContent('12:15');
    const main = screen.getByRole('main');
    expect(within(main).queryByRole('link', { name: 'New entry' })).not.toBeInTheDocument();
    expect(
      within(main).queryByRole('link', { name: /Log the next entry/ }),
    ).not.toBeInTheDocument();
  });

  it('opens New Log Entry from the "New entry" button', async () => {
    stubToday();
    renderAppAt('/');

    const main = await screen.findByRole('main');
    await userEvent.click(await within(main).findByRole('link', { name: 'New entry' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'New log entry' }),
    ).toBeInTheDocument();
  });
});
