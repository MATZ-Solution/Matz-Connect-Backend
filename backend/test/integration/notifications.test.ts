import { startOfDayInZone, todayIn, type NewEntriesDto, type TodayEntriesDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { LogEntryModel } from '../../src/models/log-entry.model.js';
import { createEntry, createProject, createTeam } from '../support/factories.js';
import { api, signInAs, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
let team: Awaited<ReturnType<typeof createTeam>>;
let admin: SignedInEmployee;
let lead: SignedInEmployee;
let ali: SignedInEmployee;
let outsider: SignedInEmployee;
let today: string;
/** A moment before anything in a test is logged. */
let before: string;

beforeEach(async () => {
  t = buildTestApp();
  team = await createTeam({ name: 'MERN Stack' });
  const other = await createTeam({ name: 'Research' });
  admin = await signInAs(t, 'admin', { team: null });
  lead = await signInAs(t, 'team_lead', { team });
  ali = await signInAs(t, 'employee', { team });
  outsider = await signInAs(t, 'employee', { team: other });
  today = todayIn('Asia/Karachi', t.clock.now());
  before = new Date(Date.now() - 60_000).toISOString();
});

const notices = (who: SignedInEmployee, after?: string) =>
  request(t.app)
    .get(api('/notifications/new-entries'))
    .query(after === undefined ? {} : { after })
    .set(who.headers);

const read = async (who: SignedInEmployee, after = before) =>
  ((await notices(who, after).expect(200)).body as { data: NewEntriesDto }).data;

const log = (who: SignedInEmployee, description: string) =>
  createEntry(who.employee, { date: today, description });

const described = async (who: SignedInEmployee) =>
  (await read(who)).entries.map((entry) => entry.description).sort();

describe('new-log notifications (DEC-069)', () => {
  it('starts from now: the first call carries no entries, only the moment it looked', async () => {
    await log(ali, 'Already there');

    const response = await notices(admin).expect(200);

    const { data } = response.body as { data: NewEntriesDto };
    expect(data.entries).toEqual([]);
    expect(Date.parse(data.checkedAt)).not.toBeNaN();
  });

  it("tells the Admin about employees' and Team Leads' logs, oldest first, with who and what", async () => {
    const project = await createProject(team, { name: 'Website' });
    await createEntry(ali.employee, {
      date: today,
      entryType: 'project_work',
      projectId: project._id,
      description: 'Built the form',
    });
    await log(lead, 'Planned the sprint');

    const { entries } = await read(admin);

    expect(entries.map((entry) => entry.description)).toEqual([
      'Built the form',
      'Planned the sprint',
    ]);
    expect(entries[0]).toMatchObject({
      employee: { id: ali.employee.id, name: ali.employee.name },
      entryType: 'project_work',
      subject: 'Website',
    });
    expect(entries[1]?.subject).toBeNull();
  });

  it("leaves out the Admin's own logs", async () => {
    await createEntry(admin.employee, { date: today, entryType: 'other', description: 'Mine' });

    expect(await described(admin)).toEqual([]);
  });

  it('tells a Team Lead about their own team only, and never their own logs', async () => {
    await log(ali, 'Same team');
    await log(outsider, 'Other team');
    await log(lead, 'Mine');

    expect(await described(lead)).toEqual(['Same team']);
    expect(await described(admin)).toEqual(['Mine', 'Other team', 'Same team']);
  });

  it('gives only what was logged after the moment asked about', async () => {
    await log(ali, 'Earlier');

    expect((await read(admin, new Date(Date.now() + 60_000).toISOString())).entries).toEqual([]);
  });

  it('is refused to an employee, who may not see colleagues', async () => {
    expect((await notices(ali, before)).status).toBe(403);
  });

  it('is refused without signing in', async () => {
    expect((await request(t.app).get(api('/notifications/new-entries'))).status).toBe(401);
  });

  it('rejects a moment that is not a date', async () => {
    expect((await notices(admin, 'yesterday')).status).toBe(400);
  });

  it('never goes back more than an hour, however old the moment asked about', async () => {
    await log(ali, 'Recent');
    t.clock.advance(2 * 60 * 60_000);
    // The wait has signed everyone out.
    const later = await signInAs(t, 'admin', { team: null });

    expect((await read(later, '2020-01-01T00:00:00.000Z')).entries).toEqual([]);
  });
});

describe("today's logs, for the bell (DEC-072)", () => {
  const todays = (who: SignedInEmployee) =>
    request(t.app).get(api('/notifications/today')).set(who.headers);

  const listed = async (who: SignedInEmployee) =>
    ((await todays(who).expect(200)).body as { data: TodayEntriesDto }).data.entries.map(
      (entry) => entry.description,
    );

  /** Moves when an entry was logged, past the model, which stamps that itself. */
  const loggedAt = async (who: SignedInEmployee, description: string, createdAt: Date) => {
    const entry = await log(who, description);
    await LogEntryModel.collection.updateOne({ _id: entry._id }, { $set: { createdAt } });
  };

  it('holds everything logged since midnight, company time, and nothing from before', async () => {
    const midnight = startOfDayInZone(today, 'Asia/Karachi').getTime();
    await loggedAt(ali, 'Last night', new Date(midnight - 60_000));
    await loggedAt(ali, 'Just after midnight', new Date(midnight + 60_000));
    await log(lead, 'Just now');

    expect(await listed(admin)).toEqual(['Just after midnight', 'Just now']);
  });

  it('follows the same rules as the pop-ups: own team for a Team Lead, never your own', async () => {
    await log(ali, 'Same team');
    await log(outsider, 'Other team');
    await log(lead, 'Mine');
    await createEntry(admin.employee, { date: today, entryType: 'other', description: 'Admin' });

    expect(await listed(lead)).toEqual(['Same team']);
    expect((await listed(admin)).sort()).toEqual(['Mine', 'Other team', 'Same team']);
  });

  const logMany = async (count: number) => {
    const midnight = startOfDayInZone(today, 'Asia/Karachi').getTime();
    await Promise.all(
      Array.from({ length: count }, (_, index) =>
        loggedAt(ali, `Log ${index + 1}`, new Date(midnight + (index + 1) * 60_000)),
      ),
    );
  };
  const todayDto = async (who: SignedInEmployee) =>
    ((await todays(who).expect(200)).body as { data: TodayEntriesDto }).data;

  it('keeps the whole day, well past ten', async () => {
    await logMany(25);

    const day = await todayDto(admin);

    expect(day.entries.map((entry) => entry.description)).toEqual(
      Array.from({ length: 25 }, (_, index) => `Log ${index + 1}`),
    );
    expect(day.total).toBe(25);
  });

  it('keeps the newest hundred of a bigger day, and says how many there were', async () => {
    await logMany(105);

    const day = await todayDto(admin);

    expect(day.entries).toHaveLength(100);
    expect(day.entries[0]?.description).toBe('Log 6');
    expect(day.entries.at(-1)?.description).toBe('Log 105');
    expect(day.total).toBe(105);
  });

  it('is refused to an employee', async () => {
    expect((await todays(ali)).status).toBe(403);
  });
});
