import { LEARNING_COMPLETED_HINT, todayIn } from '@matz/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppAt } from '../../test/render';

const TIMEZONE = 'Asia/Karachi';
// Real-looking ids: the form validates them exactly as the API does.
const DAILY_LOG_ID = '64b7f0c2a1b2c3d4e5f60801';

function respond(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const session = {
  data: {
    accessToken: 'token',
    expiresIn: 900,
    user: {
      id: '64b7f0c2a1b2c3d4e5f60718',
      name: 'Ayesha Khan',
      email: 'ayesha@matz.test',
      role: 'employee',
      status: 'active',
      team: { id: 't1', name: 'MERN Stack' },
      permissions: ['entries:log-own', 'entries:edit-own', 'entries:view-own'],
    },
  },
};

const options = {
  data: {
    projects: [
      {
        id: DAILY_LOG_ID,
        name: 'Daily Log',
        team: { id: 't1', name: 'MERN Stack' },
        ownTeam: true,
      },
      {
        id: '64b7f0c2a1b2c3d4e5f60802',
        name: 'Survey',
        team: { id: 't2', name: 'Research' },
        ownTeam: false,
      },
    ],
    skills: [{ id: '64b7f0c2a1b2c3d4e5f60803', name: 'React', category: 'MERN / Dev' }],
  },
};

const savedEntries: unknown[] = [];

beforeEach(() => {
  savedEntries.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      if (url.endsWith('/auth/refresh')) return Promise.resolve(respond(200, session));
      if (url.endsWith('/settings')) {
        return Promise.resolve(respond(200, { data: { companyTimezone: TIMEZONE } }));
      }
      if (url.endsWith('/me/entry-options')) return Promise.resolve(respond(200, options));
      if (url.endsWith('/me/entries') && init?.method === 'POST') {
        const body = JSON.parse(typeof init.body === 'string' ? init.body : '{}') as Record<
          string,
          unknown
        >;
        savedEntries.push(body);
        return Promise.resolve(
          respond(201, {
            data: { id: 'e1', ...body, minutes: 90, hours: 1.5, editable: true },
            meta: { dayTotalHours: 1.5, warnings: [] },
          }),
        );
      }
      return Promise.resolve(
        respond(200, { data: [], meta: { page: 1, pageSize: 100, totalItems: 0, totalPages: 0 } }),
      );
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** MUI names a dropdown by its label followed by its current value, so match the label as a prefix. */
const dropdown = (label: string) => ({ name: new RegExp(`^${label}`) });

async function chooseOption(label: string, option: string) {
  await userEvent.click(await screen.findByRole('combobox', dropdown(label)));
  await userEvent.click(
    await within(screen.getByRole('listbox')).findByRole('option', { name: option }),
  );
}

function setTime(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('New Log Entry (EMP06–EMP11)', () => {
  it('shows who the entry is for, locked to the signed-in employee (EMP06)', async () => {
    renderAppAt('/entries/new');

    const employee = await screen.findByLabelText('Employee');
    expect(employee).toHaveValue('Ayesha Khan');
    expect(employee).toBeDisabled();
    expect(screen.getByLabelText('Date')).toHaveValue(todayIn(TIMEZONE));
  });

  it('shows the project field only for Project Work and the skill field only for learning', async () => {
    renderAppAt('/entries/new');
    await screen.findByLabelText('Employee');
    expect(screen.queryByRole('combobox', dropdown('Project'))).not.toBeInTheDocument();

    await chooseOption('Entry type', 'Project Work');
    expect(await screen.findByRole('combobox', dropdown('Project'))).toBeInTheDocument();
    expect(screen.queryByRole('combobox', dropdown('Skill'))).not.toBeInTheDocument();

    await chooseOption('Entry type', 'Learning/Upskilling');
    expect(await screen.findByRole('combobox', dropdown('Skill'))).toBeInTheDocument();
    expect(screen.queryByRole('combobox', dropdown('Project'))).not.toBeInTheDocument();
  });

  it('explains what Completed means for learning entries (EMP11, D02)', async () => {
    renderAppAt('/entries/new');
    await screen.findByLabelText('Employee');

    await chooseOption('Entry type', 'Learning/Upskilling');

    expect(await screen.findByText(LEARNING_COMPLETED_HINT)).toBeInTheDocument();
  });

  it('shows the hours before saving, calculated from the times (EMP09)', async () => {
    renderAppAt('/entries/new');
    await screen.findByLabelText('Employee');

    setTime('Start time', '09:00');
    setTime('End time', '10:30');

    expect(await screen.findByText('1.50 hours')).toBeInTheDocument();
  });

  it('refuses an end time that is not after the start time (EMP17)', async () => {
    renderAppAt('/entries/new');
    await screen.findByLabelText('Employee');
    await chooseOption('Entry type', 'Meeting');
    await userEvent.type(screen.getByLabelText('Description'), 'Stand-up');
    setTime('Start time', '17:00');
    setTime('End time', '09:00');
    await chooseOption('Status', 'Completed');

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findByText('End time must be later than start time')).toBeInTheDocument();
    expect(savedEntries).toHaveLength(0);
  });

  it('saves, then clears the form and stays open for the next entry (EMP10)', async () => {
    renderAppAt('/entries/new');
    await screen.findByLabelText('Employee');
    await chooseOption('Entry type', 'Project Work');
    await chooseOption('Project', 'Daily Log');
    await userEvent.type(screen.getByLabelText('Description'), 'Built the form');
    setTime('Start time', '09:00');
    setTime('End time', '10:30');
    await chooseOption('Status', 'In Progress');

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findByText(/Entry saved: 1\.50 hours/)).toBeInTheDocument();
    expect(savedEntries[0]).toMatchObject({
      entryType: 'project_work',
      projectId: DAILY_LOG_ID,
      description: 'Built the form',
      startTime: '09:00',
      endTime: '10:30',
      status: 'in_progress',
    });
    expect(savedEntries[0]).not.toHaveProperty('hours');
    expect(screen.getByLabelText('Description')).toHaveValue('');
    // The next task usually starts when the last one ended.
    expect(screen.getByLabelText('Start time')).toHaveValue('10:30');
    expect(screen.getByRole('heading', { name: 'New log entry', level: 1 })).toBeInTheDocument();
  });
});
