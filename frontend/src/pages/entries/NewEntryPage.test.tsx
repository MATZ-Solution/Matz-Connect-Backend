import { LEARNING_COMPLETED_HINT, todayIn } from '@matz/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { formatCalendarDate } from '../../utils/format/format';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppAt } from '../../test/render';

const TIMEZONE = 'Asia/Karachi';
// Real-looking ids: the form validates them exactly as the API does.
const DAILY_LOG_ID = '64b7f0c2a1b2c3d4e5f60801';
const NEW_SKILL_ID = '64b7f0c2a1b2c3d4e5f60899';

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
      team: { id: 't1', name: 'MERN Stack' } as { id: string; name: string } | null,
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

const NEW_CATEGORY_ID = '64b7f0c2a1b2c3d4e5f60898';
const removedCategories: string[] = [];
/** The Admin's categories in the stubbed options; the other roles have none. */
const categoriesOf = (data: object) =>
  (data as { categories?: { id: string; name: string }[] }).categories ?? [];
const savedEntries: unknown[] = [];
/** Entries already logged on the day shown, as the entry list returns them. */
let dayEntries: unknown[] = [];

beforeEach(() => {
  savedEntries.length = 0;
  dayEntries = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      if (url.endsWith('/auth/refresh')) return Promise.resolve(respond(200, session));
      if (url.endsWith('/settings')) {
        return Promise.resolve(respond(200, { data: { companyTimezone: TIMEZONE } }));
      }
      if (url.endsWith('/me/entry-options')) return Promise.resolve(respond(200, options));
      if (url.endsWith('/me/skills') && init?.method === 'POST') {
        const body = JSON.parse(typeof init.body === 'string' ? init.body : '{}') as {
          name: string;
          category?: string;
        };
        const skill = { id: NEW_SKILL_ID, name: body.name, category: body.category ?? 'General' };
        options.data.skills.push(skill);
        return Promise.resolve(respond(201, { data: skill }));
      }
      if (url.endsWith('/entry-categories') && init?.method === 'POST') {
        const body = JSON.parse(typeof init.body === 'string' ? init.body : '{}') as {
          name: string;
        };
        const category = { id: NEW_CATEGORY_ID, name: body.name };
        categoriesOf(options.data).push(category);
        return Promise.resolve(respond(201, { data: category }));
      }
      if (url.includes('/entry-categories/') && init?.method === 'DELETE') {
        const id = url.split('/').at(-1);
        removedCategories.push(id ?? '');
        const list = categoriesOf(options.data);
        list.splice(
          list.findIndex((category) => category.id === id),
          1,
        );
        return Promise.resolve(new Response(null, { status: 204 }));
      }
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
        respond(200, {
          data: url.includes('/me/entries?') ? dayEntries : [],
          meta: { page: 1, pageSize: 100, totalItems: dayEntries.length, totalPages: 1 },
        }),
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

/** Entry type and status are one-tap choices: radio buttons in a named group. */
async function choose(group: string, option: string) {
  const choices = await screen.findByRole('radiogroup', { name: group });
  await userEvent.click(within(choices).getByRole('radio', { name: option }));
}

function setTime(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('New Log Entry (EMP06–EMP11)', () => {
  it('shows who the entry is for and for which day, as one line (EMP06, DEC-046)', async () => {
    renderAppAt('/entries/new');

    const details = await screen.findByRole('group', { name: 'Entry details' });

    expect(details).toHaveTextContent(`${formatCalendarDate(todayIn(TIMEZONE))} · Ayesha Khan`);
    expect(details).toHaveTextContent('Entries are logged for today only.');
    // DEC-030: nothing to edit or pick.
    expect(within(details).queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open calendar' })).toBeNull();
  });

  it('does not save an empty form: every required field is flagged and nothing is sent', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findAllByText('Required')).not.toHaveLength(0);
    expect(savedEntries).toHaveLength(0);
  });

  it('does not save Project Work without a status or a project, and sends nothing', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    await choose('Entry type', 'Project Work');
    await userEvent.type(screen.getByLabelText('Description'), 'Built the form');
    setTime('Start time', '09:00');
    setTime('End time', '10:00');

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findByText('Choose a project')).toBeInTheDocument();
    expect(await screen.findAllByText('Required')).not.toHaveLength(0);
    expect(savedEntries).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1, name: 'New log entry' })).toBeInTheDocument();
  });

  it('says a meeting is marked Completed automatically, and saves it that way', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    await choose('Entry type', 'Meeting');
    expect(screen.getByText(/set automatically/)).toHaveTextContent('Status: Completed');
    await userEvent.type(screen.getByLabelText('Description'), 'Stand-up');
    setTime('Start time', '09:00');
    setTime('End time', '09:30');
    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    await waitFor(() => expect(savedEntries).toHaveLength(1));
    expect(savedEntries[0]).toMatchObject({ entryType: 'meeting', status: 'completed' });
  });

  it('asks a meeting for its times but not for a status (DEC-030)', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    expect(screen.getByRole('radiogroup', { name: 'Status' })).toBeInTheDocument();

    await choose('Entry type', 'Meeting');

    expect(screen.queryByRole('radiogroup', { name: 'Status' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Start time')).toBeInTheDocument();
    expect(screen.getByLabelText('End time')).toBeInTheDocument();
  });

  it('asks Bench for its times but not for a status (DEC-030)', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    await choose('Entry type', 'Bench');

    expect(screen.queryByRole('radiogroup', { name: 'Status' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Start time')).toBeInTheDocument();
    expect(screen.getByLabelText('End time')).toBeInTheDocument();
    expect(screen.getByText(/set automatically/)).toHaveTextContent('Status: Completed');
  });

  it('asks Leave/Off how many days, with no times and no status (DEC-083)', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    await choose('Entry type', 'Leave/Off');

    expect(screen.getByRole('group', { name: 'How many days' })).toHaveTextContent('1 day');
    expect(screen.queryByLabelText('Start time')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('End time')).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Status' })).not.toBeInTheDocument();
  });

  it('saves Leave/Off for the days chosen, marked Completed (DEC-083)', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    await choose('Entry type', 'Leave/Off');
    await userEvent.type(screen.getByLabelText('Description'), 'Family event');
    await userEvent.click(screen.getByRole('button', { name: 'One day more' }));
    await userEvent.click(screen.getByRole('button', { name: 'One day more' }));

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    await waitFor(() => expect(savedEntries).toHaveLength(1));
    expect(savedEntries[0]).toMatchObject({
      entryType: 'leave_off',
      days: 3,
      status: 'completed',
    });
  });

  it('still asks Project Work for a status', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    await choose('Entry type', 'Project Work');

    expect(screen.getByRole('radiogroup', { name: 'Status' })).toBeInTheDocument();
    expect(screen.getByLabelText('Start time')).toBeInTheDocument();
  });

  it('shows the project field only for Project Work and the skill field only for learning', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    expect(screen.queryByRole('combobox', dropdown('Project'))).not.toBeInTheDocument();

    await choose('Entry type', 'Project Work');
    expect(await screen.findByRole('combobox', dropdown('Project'))).toBeInTheDocument();
    expect(screen.queryByRole('combobox', dropdown('Skill'))).not.toBeInTheDocument();

    await choose('Entry type', 'Learning/Upskilling');
    expect(await screen.findByRole('combobox', dropdown('Skill'))).toBeInTheDocument();
    expect(screen.queryByRole('combobox', dropdown('Project'))).not.toBeInTheDocument();
  });

  it('explains what Completed means for learning entries (EMP11, D02)', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    await choose('Entry type', 'Learning/Upskilling');

    expect(await screen.findByText(LEARNING_COMPLETED_HINT)).toBeInTheDocument();
  });

  it('shows the hours before saving, calculated from the times (EMP09)', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    setTime('Start time', '09:00');
    setTime('End time', '10:30');

    expect(await screen.findByText('1h 30m')).toBeInTheDocument();
  });

  it('refuses an end time that is not after the start time (EMP17)', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    await choose('Entry type', 'Meeting');
    await userEvent.type(screen.getByLabelText('Description'), 'Stand-up');
    setTime('Start time', '17:00');
    setTime('End time', '09:00');

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findByText('End time must be later than start time')).toBeInTheDocument();
    expect(savedEntries).toHaveLength(0);
  });

  it('saves, then clears the form and stays open for the next entry (EMP10)', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    await choose('Entry type', 'Project Work');
    await chooseOption('Project', 'Daily Log');
    await userEvent.type(screen.getByLabelText('Description'), 'Built the form');
    setTime('Start time', '09:00');
    setTime('End time', '10:30');
    await choose('Status', 'In Progress');

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findByText(/Entry saved: 1h 30m/)).toBeInTheDocument();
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

describe('logging an entry quickly (NFR13)', () => {
  it('shows every entry type and status as a one-tap choice', async () => {
    renderAppAt('/entries/new');

    const types = await screen.findByRole('radiogroup', { name: 'Entry type' });
    const statuses = screen.getByRole('radiogroup', { name: 'Status' });
    expect(within(types).getAllByRole('radio')).toHaveLength(6);
    expect(within(statuses).getAllByRole('radio')).toHaveLength(5);

    await choose('Entry type', 'Meeting');
    expect(within(types).getByRole('radio', { name: 'Meeting' })).toBeChecked();
  });

  it("starts the next entry when the day's last one ended", async () => {
    dayEntries = [
      { id: 'a', startTime: '09:00', endTime: '09:15', minutes: 15 },
      { id: 'b', startTime: '09:15', endTime: '11:00', minutes: 105 },
    ];
    renderAppAt('/entries/new');

    await waitFor(() => expect(screen.getByLabelText('Start time')).toHaveValue('11:00'));
  });

  it('sets the end time from the start with one tap', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    setTime('Start time', '09:00');

    await userEvent.click(screen.getByRole('button', { name: 'End 30 min after the start' }));

    expect(screen.getByLabelText('End time')).toHaveValue('09:30');
    expect(await screen.findByText('30m')).toBeInTheDocument();
  });

  it('keeps notes out of the way until they are wanted', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    expect(screen.queryByLabelText('Notes (optional)')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add notes' }));

    expect(screen.getByLabelText('Notes (optional)')).toBeInTheDocument();
  });
});

describe('New Log Entry as the Admin (DEC-031)', () => {
  const RESEARCH_ID = '64b7f0c2a1b2c3d4e5f60804';
  const employeeUser = { ...session.data.user };
  const optionsBefore = { ...options.data };

  beforeEach(() => {
    session.data.user = { ...employeeUser, name: 'Talha Sheikh', role: 'admin', team: null };
    options.data = {
      ...optionsBefore,
      teams: [
        { id: RESEARCH_ID, name: 'Research' },
        { id: 't1', name: 'MERN Stack' },
      ],
    } as typeof options.data;
  });

  afterEach(() => {
    session.data.user = employeeUser;
    options.data = optionsBefore;
  });

  it('offers only Talked with a team and Other', async () => {
    renderAppAt('/entries/new');
    const types = await screen.findByRole('radiogroup', { name: 'Entry type' });

    expect(
      within(types)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('value')),
    ).toEqual(['team_talk', 'other']);
    expect(within(types).queryByRole('radio', { name: 'Bench' })).not.toBeInTheDocument();
    expect(within(types).queryByRole('radio', { name: 'Meeting' })).not.toBeInTheDocument();
  });

  it('asks for the team talked with, takes no status, and saves the team', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    await choose('Entry type', 'Talked with a team');
    expect(screen.queryByRole('radiogroup', { name: 'Status' })).not.toBeInTheDocument();
    await chooseOption('Team', 'Research');
    await userEvent.type(screen.getByLabelText('Description'), 'Agreed the scope');
    setTime('Start time', '10:00');
    setTime('End time', '10:30');
    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    await waitFor(() => expect(savedEntries).toHaveLength(1));
    expect(savedEntries[0]).toMatchObject({
      entryType: 'team_talk',
      withTeamId: RESEARCH_ID,
      status: 'completed',
    });
  });

  it('does not save Talked with a team until a team is chosen', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    await choose('Entry type', 'Talked with a team');
    await userEvent.type(screen.getByLabelText('Description'), 'Agreed the scope');
    setTime('Start time', '10:00');
    setTime('End time', '10:30');

    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findByText('Choose a team')).toBeInTheDocument();
    expect(savedEntries).toHaveLength(0);
  });

  it('saves Other with just a description and times', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });

    await choose('Entry type', 'Other');
    expect(screen.queryByRole('combobox', dropdown('Team'))).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Description'), 'Budget review');
    setTime('Start time', '11:00');
    setTime('End time', '12:00');
    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    await waitFor(() => expect(savedEntries).toHaveLength(1));
    expect(savedEntries[0]).toMatchObject({ entryType: 'other', status: 'completed' });
  });
});

describe('adding a skill of my own while logging (DEC-032)', () => {
  afterEach(() => {
    options.data.skills = options.data.skills.filter((skill) => skill.id !== NEW_SKILL_ID);
  });

  it('adds a skill that is not in the list, chooses it, and saves the entry against it', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    await choose('Entry type', 'Learning/Upskilling');

    await userEvent.type(screen.getByLabelText('Not in the list? Add a skill'), 'Rust');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(await screen.findByRole('combobox', dropdown('Skill'))).toHaveTextContent('Rust');
    await userEvent.type(screen.getByLabelText('Description'), 'Ownership and borrowing');
    setTime('Start time', '09:00');
    setTime('End time', '10:00');
    await choose('Status', 'In Progress');
    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));

    await waitFor(() => expect(savedEntries).toHaveLength(1));
    expect(savedEntries[0]).toMatchObject({ entryType: 'learning', skillId: NEW_SKILL_ID });
  });

  it('asks for a name before adding, and sends nothing', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('group', { name: 'Entry details' });
    await choose('Entry type', 'Learning/Upskilling');

    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(await screen.findByText('Required')).toBeInTheDocument();
    expect(options.data.skills.map((skill) => skill.id)).not.toContain(NEW_SKILL_ID);
  });
});

describe("the Admin's own categories (DEC-040)", () => {
  const HIRING_ID = '64b7f0c2a1b2c3d4e5f60897';
  const employeeUser = { ...session.data.user };
  const optionsBefore = { ...options.data };

  beforeEach(() => {
    removedCategories.length = 0;
    session.data.user = { ...employeeUser, name: 'Talha Sheikh', role: 'admin', team: null };
    options.data = {
      ...optionsBefore,
      teams: [{ id: 't1', name: 'MERN Stack' }],
      categories: [{ id: HIRING_ID, name: 'Hiring' }],
    } as typeof options.data;
  });

  afterEach(() => {
    session.data.user = employeeUser;
    options.data = optionsBefore;
  });

  const types = () => screen.findByRole('radiogroup', { name: 'Entry type' });
  const values = async () =>
    within(await types())
      .getAllByRole('radio')
      .map((radio) => radio.getAttribute('value'));

  async function fillAndSave() {
    await userEvent.type(screen.getByLabelText('Description'), 'Interviews');
    setTime('Start time', '10:00');
    setTime('End time', '11:00');
    await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(savedEntries).toHaveLength(1));
  }

  it('lists the saved categories between the two permanent choices', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('radio', { name: 'Hiring' });

    expect(await values()).toEqual(['team_talk', `category:${HIRING_ID}`, 'other']);
  });

  it('gives only the saved categories a remove button', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('radio', { name: 'Hiring' });

    expect(screen.getByRole('button', { name: 'Remove category Hiring' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove category Other/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Remove category Talked/ })).toBeNull();
  });

  it('saves an entry under a chosen category', async () => {
    renderAppAt('/entries/new');
    await userEvent.click(await screen.findByRole('radio', { name: 'Hiring' }));
    await fillAndSave();

    expect(savedEntries[0]).toMatchObject({ entryType: 'other', categoryId: HIRING_ID });
  });

  it('makes a new category while logging, selects it, and saves under it', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('radio', { name: 'Hiring' });
    await userEvent.click(screen.getByRole('radio', { name: 'Other' }));

    await userEvent.type(screen.getByLabelText('Save as a new category (optional)'), 'Budget');
    await userEvent.click(screen.getByRole('button', { name: 'Add category' }));

    expect(await screen.findByRole('radio', { name: 'Budget' })).toBeChecked();
    await fillAndSave();
    expect(savedEntries[0]).toMatchObject({ entryType: 'other', categoryId: NEW_CATEGORY_ID });
  });

  it('removes a category after asking, and falls back to Other if it was chosen', async () => {
    renderAppAt('/entries/new');
    await userEvent.click(await screen.findByRole('radio', { name: 'Hiring' }));

    await userEvent.click(screen.getByRole('button', { name: 'Remove category Hiring' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove Hiring?' });
    expect(dialog).toHaveTextContent('Past entries keep it');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));

    // The page behind an open dialog is hidden, so wait for the dialog to close first.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('radio', { name: 'Hiring' })).toBeNull());
    expect(removedCategories).toEqual([HIRING_ID]);
    expect(screen.getByRole('radio', { name: 'Other' })).toBeChecked();
  });

  it('keeps a category when the Admin cancels the removal', async () => {
    renderAppAt('/entries/new');
    await screen.findByRole('radio', { name: 'Hiring' });

    await userEvent.click(screen.getByRole('button', { name: 'Remove category Hiring' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove Hiring?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(removedCategories).toEqual([]);
    expect(screen.getByRole('radio', { name: 'Hiring' })).toBeInTheDocument();
  });
});
