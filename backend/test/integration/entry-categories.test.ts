import {
  todayIn,
  type EntryOptionsDto,
  type ListResponse,
  type LogEntryDto,
  type SaveEntryResponse,
} from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { api, signInAs, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
let admin: SignedInEmployee;
let employee: SignedInEmployee;
let today: string;

beforeEach(async () => {
  t = buildTestApp();
  admin = await signInAs(t, 'admin', { team: null });
  employee = await signInAs(t, 'employee');
  today = todayIn('Asia/Karachi', t.clock.now());
});

const add = (name: string, who: SignedInEmployee = admin) =>
  request(t.app).post(api('/entry-categories')).set(who.headers).send({ name });

const addOk = async (name: string) => {
  const response = await add(name);
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return (response.body as { data: { id: string; name: string } }).data;
};

const remove = (id: string, who: SignedInEmployee = admin) =>
  request(t.app)
    .delete(api(`/entry-categories/${id}`))
    .set(who.headers);

const categoriesOffered = async (who: SignedInEmployee = admin) => {
  const response = await request(t.app).get(api('/me/entry-options')).set(who.headers).expect(200);
  return (response.body as { data: EntryOptionsDto }).data.categories.map((c) => c.name);
};

const log = (categoryId: string | null, overrides: Record<string, unknown> = {}) =>
  request(t.app)
    .post(api('/me/entries'))
    .set(admin.headers)
    .send({
      date: today,
      entryType: 'other',
      categoryId,
      description: 'Interviewed a candidate',
      startTime: '10:00',
      endTime: '11:00',
      ...overrides,
    });

describe("the Admin's own entry categories (DEC-040)", () => {
  it('saves a new category and offers it on the next entry', async () => {
    await addOk('Hiring');
    await addOk('Budget');

    expect(await categoriesOffered()).toEqual(['Budget', 'Hiring']);
  });

  it('logs an entry under a category, which shows in history', async () => {
    const hiring = await addOk('Hiring');

    const response = await log(hiring.id);

    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect((response.body as SaveEntryResponse).data).toMatchObject({
      entryType: 'other',
      category: { id: hiring.id, name: 'Hiring' },
      status: 'completed',
    });
    const history = await request(t.app).get(api('/me/entries')).set(admin.headers);
    expect((history.body as ListResponse<LogEntryDto>).data[0]?.category?.name).toBe('Hiring');
  });

  it('still logs a plain Other entry with no category', async () => {
    const response = await log(null);

    expect(response.status).toBe(201);
    expect((response.body as SaveEntryResponse).data.category).toBeNull();
  });

  it('drops a category on every type but Other', async () => {
    const hiring = await addOk('Hiring');

    const response = await log(hiring.id, { entryType: 'team_talk', withTeamId: undefined });

    // Talked with a team still needs its team, and never carries a category.
    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body)).toContain('withTeamId');
  });

  it('removes a category from new entries but keeps it on past entries', async () => {
    const hiring = await addOk('Hiring');
    await log(hiring.id);

    expect((await remove(hiring.id)).status).toBe(204);

    expect(await categoriesOffered()).toEqual([]);
    const history = await request(t.app).get(api('/me/entries')).set(admin.headers);
    expect((history.body as ListResponse<LogEntryDto>).data[0]?.category?.name).toBe('Hiring');
    expect((await log(hiring.id, { startTime: '12:00', endTime: '13:00' })).status).toBe(400);
  });

  it('refuses a name already in use, ignoring capitals, and the two permanent names', async () => {
    await addOk('Hiring');

    expect((await add('hiring')).status).toBe(409);
    for (const permanent of ['Other', 'talked with a team']) {
      expect((await add(permanent)).status).toBe(400);
    }
    expect((await add('   ')).status).toBe(400);
  });

  it('brings back a removed category when it is added again', async () => {
    const first = await addOk('Hiring');
    await remove(first.id);

    const again = await addOk('Hiring');

    expect(again.id).toBe(first.id);
    expect(await categoriesOffered()).toEqual(['Hiring']);
  });

  it('answers 404 for removing something that is not there', async () => {
    expect((await remove('64b7f0c2a1b2c3d4e5f60718')).status).toBe(404);
  });

  it('is the Admin alone: no one else can add, remove or see categories', async () => {
    const hiring = await addOk('Hiring');
    const lead = await signInAs(t, 'team_lead');

    for (const who of [employee, lead]) {
      expect((await add('Mine', who)).status).toBe(403);
      expect((await remove(hiring.id, who)).status).toBe(403);
      expect(await categoriesOffered(who)).toEqual([]);
    }
  });
});
