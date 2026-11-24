import {
  todayIn,
  type EntryOptionsDto,
  type LogEntryDto,
  type SaveEntryResponse,
} from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEntry, createTeam } from '../support/factories.js';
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

const talk = (withTeamId: string | null, overrides: Record<string, unknown> = {}) => ({
  date: today,
  entryType: 'team_talk',
  withTeamId,
  description: 'Agreed the sprint scope',
  startTime: '10:00',
  endTime: '10:45',
  ...overrides,
});

const other = (overrides: Record<string, unknown> = {}) => ({
  date: today,
  entryType: 'other',
  description: 'Reviewed the budget',
  startTime: '11:00',
  endTime: '12:00',
  ...overrides,
});

const create = (body: object, who: SignedInEmployee) =>
  request(t.app).post(api('/me/entries')).set(who.headers).send(body);

describe('the Admin logs two entry types (DEC-031)', () => {
  it('logs time talking with a team, which is recorded and counts as worked time', async () => {
    const team = await createTeam({ name: 'Marketing' });

    const response = await create(talk(team.id), admin);

    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const { data } = response.body as SaveEntryResponse;
    expect(data).toMatchObject({
      entryType: 'team_talk',
      withTeam: { id: team.id, name: 'Marketing' },
      status: 'completed',
      hours: 0.75,
      project: null,
      skill: null,
    });
  });

  it('requires the team for Talked with a team', async () => {
    const response = await create(talk(null), admin);

    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body)).toContain('withTeamId');
  });

  it('refuses a team that does not exist or is inactive', async () => {
    const inactive = await createTeam({ status: 'inactive' });

    expect((await create(talk('64b7f0c2a1b2c3d4e5f60718'), admin)).status).toBe(400);
    expect((await create(talk(inactive.id), admin)).status).toBe(400);
  });

  it('logs Other with a description and times, and no status', async () => {
    const response = await create(other({ status: 'blocked' }), admin);

    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect((response.body as SaveEntryResponse).data).toMatchObject({
      entryType: 'other',
      status: 'completed',
      withTeam: null,
    });
  });

  it('refuses the six employee types for the Admin', async () => {
    const response = await create(
      {
        date: today,
        entryType: 'meeting',
        description: 'Stand-up',
        startTime: '09:00',
        endTime: '09:30',
      },
      admin,
    );

    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body)).toContain('entryType');
  });

  it.each(['employee', 'team_lead'] as const)('refuses both admin types for a %s', async (role) => {
    const who = role === 'employee' ? employee : await signInAs(t, 'team_lead');
    const team = await createTeam();

    expect((await create(talk(team.id), who)).status).toBe(400);
    expect((await create(other(), who)).status).toBe(400);
  });

  it('still applies the other entry rules: today only and no overlap', async () => {
    const yesterday = todayIn('Asia/Karachi', new Date(t.clock.now().getTime() - 86_400_000));
    expect((await create(other({ date: yesterday }), admin)).status).toBe(400);

    expect((await create(other(), admin)).status).toBe(201);
    expect((await create(other({ startTime: '11:30', endTime: '12:30' }), admin)).status).toBe(400);
  });

  it('lets an employee still log the six types, unchanged', async () => {
    const response = await create(
      {
        date: today,
        entryType: 'meeting',
        description: 'Stand-up',
        startTime: '09:00',
        endTime: '09:30',
      },
      employee,
    );
    expect(response.status).toBe(201);
  });

  it('shows the team on the Admin history and lists teams only for the Admin', async () => {
    const team = await createTeam({ name: 'Research' });
    await create(talk(team.id), admin);

    const history = await request(t.app).get(api('/me/entries')).set(admin.headers);
    const entries = (history.body as { data: LogEntryDto[] }).data;
    expect(entries[0]?.withTeam).toEqual({ id: team.id, name: 'Research' });

    const adminOptions = await request(t.app).get(api('/me/entry-options')).set(admin.headers);
    expect(
      (adminOptions.body as { data: EntryOptionsDto }).data.teams.map((x) => x.name),
    ).toContain('Research');
    const employeeOptions = await request(t.app)
      .get(api('/me/entry-options'))
      .set(employee.headers);
    expect((employeeOptions.body as { data: EntryOptionsDto }).data.teams).toEqual([]);
  });

  it('lets the Admin correct an employee entry with an employee type, not an admin one', async () => {
    const entry = await createEntry(employee.employee, {
      date: today,
      entryType: 'meeting',
      startTime: '09:00',
      endTime: '09:30',
    });
    const url = api(`/employees/${employee.employee.id}/entries/${entry.id}`);
    const body = {
      date: today,
      entryType: 'bench',
      description: 'Corrected',
      startTime: '09:00',
      endTime: '09:30',
    };

    expect((await request(t.app).put(url).set(admin.headers).send(body)).status).toBe(200);
    expect(
      (
        await request(t.app)
          .put(url)
          .set(admin.headers)
          .send({ ...body, entryType: 'other' })
      ).status,
    ).toBe(400);
  });
});
