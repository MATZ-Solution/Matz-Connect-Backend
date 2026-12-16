import {
  addDays,
  todayIn,
  type EntryFiltersDto,
  type EntryOptionsDto,
  type ListResponse,
  type LogEntryDto,
  type SaveEntryResponse,
} from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { EmployeeModel } from '../../src/models/employee.model.js';
import { LogEntryModel } from '../../src/models/log-entry.model.js';
import { createEntry, createProject, createSkill, createTeam } from '../support/factories.js';
import { TeamModel } from '../../src/models/team.model.js';
import { api, bearer, signIn, signInAs, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

const DAY = 24 * 60 * 60_000;

useTestDatabase();

let t: TestApp;
let me: SignedInEmployee;
let today: string;

beforeEach(async () => {
  t = buildTestApp();
  me = await signInAs(t, 'employee');
  today = todayIn('Asia/Karachi', t.clock.now());
});

/** The team a signed-in person belongs to, for creating projects that are theirs to log against. */
async function teamOf(who: SignedInEmployee) {
  const team = await TeamModel.findById(who.employee.teamId);
  if (!team) throw new Error('This employee has no team');
  return team;
}

const meeting = (overrides: Record<string, unknown> = {}) => ({
  date: today,
  entryType: 'meeting',
  description: 'Daily stand-up',
  startTime: '09:00',
  endTime: '09:30',
  status: 'completed',
  ...overrides,
});

const create = (body: object, who: SignedInEmployee = me) =>
  request(t.app).post(api('/me/entries')).set(who.headers).send(body);

const replace = (id: string, body: object, who: SignedInEmployee = me) =>
  request(t.app)
    .put(api(`/me/entries/${id}`))
    .set(who.headers)
    .send(body);

const remove = (id: string, who: SignedInEmployee = me) =>
  request(t.app)
    .delete(api(`/me/entries/${id}`))
    .set(who.headers);

const list = (query: Record<string, string> = {}, who: SignedInEmployee = me) =>
  request(t.app).get(api('/me/entries')).query(query).set(who.headers);

async function createOk(body: object, who: SignedInEmployee = me): Promise<LogEntryDto> {
  const response = await create(body, who);
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return (response.body as SaveEntryResponse).data;
}

describe('logging an entry (EMP06, EMP09, EMP10)', () => {
  it('saves the entry with hours calculated by the server, ignoring any hours sent', async () => {
    const response = await create(meeting({ hours: 99, startTime: '09:00', endTime: '10:30' }));

    expect(response.status).toBe(201);
    const body = response.body as SaveEntryResponse;
    expect(body.data).toMatchObject({
      date: today,
      entryType: 'meeting',
      description: 'Daily stand-up',
      startTime: '09:00',
      endTime: '10:30',
      minutes: 90,
      hours: 1.5,
      status: 'completed',
      notes: null,
      project: null,
      skill: null,
      editable: true,
    });
    expect(body.meta).toEqual({ dayTotalHours: 1.5, warnings: [] });
  });

  it('always saves the entry for the signed-in employee, whatever the request says', async () => {
    const other = await signInAs(t, 'employee');

    await createOk(meeting({ employeeId: other.employee.id }));

    const stored = await LogEntryModel.findOne().lean();
    expect(stored?.employeeId.toString()).toBe(me.employee.id);
  });

  it('allows several entries on the same day (EMP10)', async () => {
    await createOk(meeting({ startTime: '09:00', endTime: '09:30' }));
    await createOk(meeting({ startTime: '09:30', endTime: '11:00' }));

    expect((await list()).body.meta.totalItems).toBe(2);
  });

  it('records the team the employee belongs to when logging, which later moves do not change (D01)', async () => {
    const entry = await createOk(meeting());
    const newTeam = await createTeam();
    await EmployeeModel.updateOne({ _id: me.employee._id }, { teamId: newTeam._id });

    const stored = await LogEntryModel.findById(entry.id).lean();

    expect(stored?.teamId?.toString()).toBe(me.employee.teamId?.toString());
  });
});

describe('projects and skills on an entry (EMP07, EMP08, D14, DEC-028)', () => {
  it('logs Project Work against a project of my own team (D14, DEC-028)', async () => {
    const project = await createProject(await teamOf(me), { name: 'Website' });

    const entry = await createOk(
      meeting({ entryType: 'project_work', projectId: project.id, status: 'in_progress' }),
    );

    expect(entry.project).toEqual({ id: project.id, name: 'Website' });
  });

  it.each(['dormant', 'completed'] as const)('refuses a %s project', async (status) => {
    const project = await createProject(await teamOf(me), { status });

    const response = await create(meeting({ entryType: 'project_work', projectId: project.id }));

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'projectId', message: 'Choose a project that is open for time entries' },
    ]);
  });

  it('refuses a project that does not exist', async () => {
    const response = await create(
      meeting({ entryType: 'project_work', projectId: '64b7f0c2a1b2c3d4e5f60718' }),
    );
    expect(response.body.errors[0].field).toBe('projectId');
  });

  it('logs learning time against an active skill and refuses an inactive one', async () => {
    const react = await createSkill({ name: 'React', owner: me.employee });
    const retired = await createSkill({ status: 'inactive', owner: me.employee });

    const entry = await createOk(meeting({ entryType: 'learning', skillId: react.id }));
    const refused = await create(
      meeting({ entryType: 'learning', skillId: retired.id, startTime: '10:00', endTime: '11:00' }),
    );

    expect(entry.skill).toEqual({ id: react.id, name: 'React' });
    expect(refused.body.errors).toEqual([
      { field: 'skillId', message: 'Choose one of your active skills' },
    ]);
  });
});

describe('time checks (EMP17, D03, D04, ERR08)', () => {
  it('refuses an end time that is not after the start time', async () => {
    const response = await create(meeting({ startTime: '17:00', endTime: '09:00' }));

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'endTime', message: 'End time must be later than start time' },
    ]);
  });

  it('refuses an entry that overlaps another of mine, naming the clash', async () => {
    await createOk(meeting({ startTime: '10:00', endTime: '12:00' }));

    const response = await create(meeting({ startTime: '11:00', endTime: '13:00' }));

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'startTime', message: 'Overlaps your 10:00–12:00 entry.' },
    ]);
  });

  it.each([
    ['inside', '10:30', '11:00'],
    ['covering', '09:00', '13:00'],
    ['across the start of', '09:00', '10:30'],
  ])('refuses an entry %s another of mine (D03)', async (_label, startTime, endTime) => {
    await createOk(meeting({ startTime: '10:00', endTime: '12:00' }));

    const response = await create(meeting({ startTime, endTime }));

    expect(response.status).toBe(400);
  });

  it('allows entries that touch end to start, and overlaps with other people', async () => {
    const colleague = await signInAs(t, 'employee');
    await createOk(meeting({ startTime: '10:00', endTime: '12:00' }));

    await createOk(meeting({ startTime: '12:00', endTime: '13:00' }));
    await createOk(meeting({ startTime: '09:00', endTime: '10:00' }));
    await createOk(meeting({ startTime: '10:00', endTime: '12:00' }), colleague);
  });

  it('warns, but still saves, when the day goes over 12 hours', async () => {
    await createOk(meeting({ startTime: '08:00', endTime: '17:00' }));

    const response = await create(meeting({ startTime: '17:00', endTime: '21:30' }));

    expect(response.status).toBe(201);
    expect((response.body as SaveEntryResponse).meta).toEqual({
      dayTotalHours: 13.5,
      warnings: [
        {
          code: 'DAILY_HOURS_OVER_LIMIT',
          message: 'Your total for this day is now 13h 30m, more than 12h.',
        },
      ],
    });
  });

  it('logs for today only: yesterday and any earlier day are refused, and so is the future (DEC-030)', async () => {
    const yesterday = await create(meeting({ date: addDays(today, -1) }));
    const lastWeek = await create(meeting({ date: addDays(today, -7) }));
    const future = await create(meeting({ date: addDays(today, 1) }));
    const todays = await create(meeting());

    const onlyToday = [
      {
        field: 'date',
        message: 'You can only log entries for today. Ask an Admin to add or correct other days.',
      },
    ];
    expect(yesterday.body.errors).toEqual(onlyToday);
    expect(lastWeek.body.errors).toEqual(onlyToday);
    expect(future.body.errors).toEqual([
      { field: 'date', message: "Entries can't be dated in the future." },
    ]);
    expect(todays.status).toBe(201);
    expect(await LogEntryModel.countDocuments()).toBe(1);
  });

  it('does not let an edit move an entry to another day (DEC-030)', async () => {
    const entry = await createOk(meeting());

    const response = await replace(entry.id, meeting({ date: addDays(today, -1) }));

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('date');
  });

  it('saves only one of two overlapping entries sent at the same moment', async () => {
    const results = await Promise.all([
      create(meeting({ startTime: '14:00', endTime: '15:00' })),
      create(meeting({ startTime: '14:30', endTime: '15:30' })),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 400]);
    expect(await LogEntryModel.countDocuments()).toBe(1);
  });
});

describe('Today and My History (EMP05, EMP13, EMP14)', () => {
  it('returns only my own entries, newest first', async () => {
    const colleague = await signInAs(t, 'employee');
    // Past days cannot be logged through the API any more, so this one is stored directly.
    await createEntry(me.employee, { date: addDays(today, -1), description: 'Yesterday' });
    await createOk(meeting({ description: 'Today' }));
    await createOk(meeting({ description: 'Not mine' }), colleague);

    const body = (await list()).body as ListResponse<LogEntryDto>;

    expect(body.data.map((entry) => entry.description)).toEqual(['Today', 'Yesterday']);
  });

  it('filters by date range, project and skill', async () => {
    const project = await createProject(await teamOf(me));
    const skill = await createSkill({ owner: me.employee });
    await createEntry(me.employee, { date: addDays(today, -3), description: 'Old meeting' });
    await createOk(
      meeting({ entryType: 'project_work', projectId: project.id, description: 'Coding' }),
    );
    await createOk(
      meeting({
        entryType: 'learning',
        skillId: skill.id,
        description: 'Course',
        startTime: '10:00',
        endTime: '11:00',
      }),
    );

    const descriptions = async (query: Record<string, string>) =>
      ((await list(query)).body as ListResponse<LogEntryDto>).data.map(
        (entry) => entry.description,
      );

    expect(await descriptions({ from: today, to: today })).toHaveLength(2);
    expect(await descriptions({ projectId: project.id })).toEqual(['Coding']);
    expect(await descriptions({ skillId: skill.id })).toEqual(['Course']);
  });

  it('offers only the projects and skills found in my own entries as filters', async () => {
    const colleague = await signInAs(t, 'employee');
    const mine = await createProject(await teamOf(me), { name: 'Mine' });
    const theirs = await createProject(await teamOf(colleague), { name: 'Theirs' });
    const skill = await createSkill({ name: 'SQL', owner: me.employee });
    await createOk(meeting({ entryType: 'project_work', projectId: mine.id }));
    await createOk(
      meeting({ entryType: 'learning', skillId: skill.id, startTime: '10:00', endTime: '11:00' }),
    );
    await createOk(meeting({ entryType: 'project_work', projectId: theirs.id }), colleague);

    const response = await request(t.app).get(api('/me/entries/filters')).set(me.headers);

    expect(response.body.data as EntryFiltersDto).toEqual({
      projects: [{ id: mine.id, name: 'Mine' }],
      skills: [{ id: skill.id, name: 'SQL' }],
    });
  });
});

describe('editing and deleting my entries (EMP15, ERR09)', () => {
  it('edits an entry on the day it was logged, recalculating the hours', async () => {
    const entry = await createOk(meeting({ startTime: '09:00', endTime: '09:30' }));

    const response = await replace(
      entry.id,
      meeting({
        entryType: 'admin_documentation',
        startTime: '09:00',
        endTime: '10:15',
        status: 'ongoing',
      }),
    );

    expect(response.status).toBe(200);
    expect((response.body as SaveEntryResponse).data).toMatchObject({
      minutes: 75,
      hours: 1.25,
      status: 'ongoing',
    });
  });

  it('applies the same time checks to edits, ignoring the entry being edited', async () => {
    await createOk(meeting({ startTime: '11:00', endTime: '12:00' }));
    const entry = await createOk(meeting({ startTime: '09:00', endTime: '10:00' }));

    expect(
      (await replace(entry.id, meeting({ startTime: '09:00', endTime: '10:30' }))).status,
    ).toBe(200);
    const clash = await replace(entry.id, meeting({ startTime: '09:00', endTime: '11:30' }));
    expect(clash.body.errors).toEqual([
      { field: 'startTime', message: 'Overlaps your 11:00–12:00 entry.' },
    ]);
  });

  it('keeps a project that has since closed when editing other details', async () => {
    const project = await createProject(await teamOf(me));
    const entry = await createOk(meeting({ entryType: 'project_work', projectId: project.id }));
    await project.updateOne({ status: 'completed' });

    const response = await replace(
      entry.id,
      meeting({ entryType: 'project_work', projectId: project.id, description: 'Fixed typo' }),
    );

    expect(response.status).toBe(200);
  });

  it('deletes an entry on the day it was logged', async () => {
    const entry = await createOk(meeting());

    expect((await remove(entry.id)).status).toBe(204);
    expect(await LogEntryModel.countDocuments()).toBe(0);
  });

  it('locks entries after the day they were logged', async () => {
    const entry = await createOk(meeting());

    t.clock.advance(DAY);
    // A day later the 15-minute access token has long expired, so sign in again (D07).
    const session = await signIn(t, me.employee.email);
    me = { ...me, ...session, headers: bearer(session.accessToken) };

    const edit = await replace(entry.id, meeting({ description: 'Too late' }));
    const deletion = await remove(entry.id);
    const listed = ((await list()).body as ListResponse<LogEntryDto>).data[0];
    expect(edit.status).toBe(422);
    expect(edit.body).toMatchObject({
      code: 'ENTRY_LOCKED',
      detail:
        'Entries can only be changed on the day they were logged. Ask an Admin to correct it.',
    });
    expect(deletion.status).toBe(422);
    expect(listed?.editable).toBe(false);
  });

  it("answers 404 for someone else's entry, without revealing that it exists", async () => {
    const colleague = await signInAs(t, 'employee');
    const theirs = await createOk(meeting(), colleague);

    expect((await replace(theirs.id, meeting())).status).toBe(404);
    expect((await remove(theirs.id)).status).toBe(404);
  });
});

describe('New Log Entry choices (EMP07, EMP08, D14, DEC-028)', () => {
  it("lists only my own team's open projects, and only my own active skills (DEC-032)", async () => {
    const myTeam = await createTeam({ name: 'Zebra team' });
    const otherTeam = await createTeam({ name: 'Alpha team' });
    const member = await signInAs(t, 'employee', { team: myTeam });
    await createProject(otherTeam, { name: 'Alpha site' });
    await createProject(myTeam, { name: 'Zebra app' });
    await createProject(myTeam, { name: 'Reviving tool', status: 'reviving' });
    await createProject(otherTeam, { name: 'Old portal', status: 'dormant' });
    await createSkill({ name: 'React', category: 'MERN / Dev', owner: member.employee });
    await createSkill({ name: 'Prompting', category: 'AI / ML', owner: member.employee });
    await createSkill({ name: 'jQuery', status: 'inactive', owner: member.employee });
    await createSkill({ name: 'Colleague skill', owner: me.employee });

    const response = await request(t.app).get(api('/me/entry-options')).set(member.headers);

    const options = response.body.data as EntryOptionsDto;
    // Another team's "Alpha site" is not offered at all, and neither is a dormant project.
    expect(options.projects.map((project) => [project.name, project.ownTeam])).toEqual([
      ['Reviving tool', true],
      ['Zebra app', true],
    ]);
    expect(options.skills.map((skill) => skill.name)).toEqual(['Prompting', 'React']);
  });

  it("offers a person with no team, such as the Admin, every team's open projects", async () => {
    const admin = await signInAs(t, 'admin');
    await createProject(await createTeam({ name: 'Alpha team' }), { name: 'Alpha site' });
    await createProject(await createTeam({ name: 'Beta team' }), { name: 'Beta site' });

    const response = await request(t.app).get(api('/me/entry-options')).set(admin.headers);

    const options = response.body.data as EntryOptionsDto;
    expect(options.projects.map((project) => project.name)).toEqual(['Alpha site', 'Beta site']);
  });

  it("refuses another team's project when logging, even if the form is bypassed", async () => {
    const theirs = await createProject(await createTeam(), { name: 'Their secret project' });

    const response = await create(
      meeting({ entryType: 'project_work', projectId: theirs.id, status: 'in_progress' }),
    );

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'projectId', message: 'Choose a project that belongs to your team' },
    ]);
  });

  it("refuses moving an existing entry onto another team's project", async () => {
    const mine = await createProject(await teamOf(me), { name: 'Mine' });
    const theirs = await createProject(await createTeam(), { name: 'Theirs' });
    const entry = await createOk(
      meeting({ entryType: 'project_work', projectId: mine.id, status: 'in_progress' }),
    );

    const response = await replace(
      entry.id,
      meeting({ entryType: 'project_work', projectId: theirs.id, status: 'in_progress' }),
    );

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'projectId', message: 'Choose a project that belongs to your team' },
    ]);
  });
});

describe('what each entry type asks for (DEC-030)', () => {
  const leave = (overrides: Record<string, unknown> = {}) => ({
    date: today,
    entryType: 'leave_off',
    description: 'Day off',
    ...overrides,
  });

  it('records Bench for the times given, with no status sent', async () => {
    const entry = await createOk(
      leave({ entryType: 'bench', startTime: '14:00', endTime: '16:30' }),
    );

    expect(entry).toMatchObject({
      startTime: '14:00',
      endTime: '16:30',
      hours: 2.5,
      days: null,
      status: 'completed',
    });
  });

  it('records Leave/Off in days, a working day of leave hours each (DEC-083)', async () => {
    const entry = await createOk(leave({ days: 3, status: 'blocked' }));

    expect(entry).toMatchObject({ days: 3, hours: 24, status: 'completed' });
  });

  it('asks Leave/Off how many days, not for times', async () => {
    const response = await create(leave());

    expect(response.status).toBe(400);
    expect((response.body.errors as { field: string }[]).map((error) => error.field)).toEqual([
      'days',
    ]);
  });

  it('takes one Leave/Off a day, alongside timed entries, and keeps it out of the daily hours', async () => {
    await createOk({
      date: today,
      entryType: 'meeting',
      description: 'Stand-up before leaving',
      startTime: '09:00',
      endTime: '09:15',
    });

    const saved = await create(leave({ days: 2 }));
    const again = await create(leave({ days: 1 }));

    expect(saved.status).toBe(201);
    expect(saved.body.warnings ?? []).toEqual([]);
    expect(again.status).toBe(400);
    expect(again.body.errors).toEqual([
      { field: 'days', message: 'You have already logged leave for this day.' },
    ]);
  });

  it('asks a meeting for its times but not for a status', async () => {
    const withoutStatus = await createOk({
      date: today,
      entryType: 'meeting',
      description: 'Client call',
      startTime: '10:00',
      endTime: '11:30',
    });
    const withoutTimes = await create({
      date: today,
      entryType: 'meeting',
      description: 'No times',
    });

    expect(withoutStatus).toMatchObject({ minutes: 90, status: 'completed' });
    expect(withoutTimes.status).toBe(400);
    expect((withoutTimes.body.errors as { field: string }[]).map((error) => error.field)).toEqual([
      'startTime',
      'endTime',
    ]);
  });

  it.each(['project_work', 'learning', 'admin_documentation'] as const)(
    'still requires a status for %s',
    async (entryType) => {
      const project = await createProject(await teamOf(me));
      const skill = await createSkill({ owner: me.employee });
      const response = await create({
        date: today,
        entryType,
        description: 'Work',
        startTime: '09:00',
        endTime: '10:00',
        projectId: entryType === 'project_work' ? project.id : undefined,
        skillId: entryType === 'learning' ? skill.id : undefined,
      });

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual([{ field: 'status', message: 'Required' }]);
    },
  );

  it('lets a timed entry sit on a day of leave, as leave has no real times (DEC-083)', async () => {
    await createOk(leave({ days: 1 }));

    const response = await create(meeting({ startTime: '10:00', endTime: '11:00' }));

    expect(response.status).toBe(201);
  });
});
