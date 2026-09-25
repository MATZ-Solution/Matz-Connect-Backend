import {
  addDays,
  todayIn,
  type AuditRecordDto,
  type ListResponse,
  type LogEntryDto,
  type SaveEntryResponse,
  type TeamMemberDto,
} from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuditLogModel } from '../../src/modules/audit/audit-log.model.js';
import { LogEntryModel } from '../../src/modules/entries/log-entry.model.js';
import { createEmployee, createEntry, createTeam } from '../support/factories.js';
import { api, bearer, signIn, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
let admin: SignedInEmployee;
let today: string;

async function signedIn(
  employee: Awaited<ReturnType<typeof createEmployee>>,
): Promise<SignedInEmployee> {
  const session = await signIn(t, employee.email);
  return { ...session, employee, headers: bearer(session.accessToken) };
}

beforeEach(async () => {
  t = buildTestApp();
  admin = await signedIn(await createEmployee({ role: 'admin', name: 'The CTO' }));
  today = todayIn('Asia/Karachi', t.clock.now());
});

const get = (path: string, who: SignedInEmployee, query: Record<string, string> = {}) =>
  request(t.app).get(api(path)).query(query).set(who.headers);

describe('Team Members (TL03)', () => {
  it("lists the Team Lead's team with each member's status, read-only", async () => {
    const mern = await createTeam();
    const lead = await signedIn(
      await createEmployee({ role: 'team_lead', name: 'Lead', team: mern }),
    );
    await createEmployee({ name: 'Bea', team: mern, status: 'onboarding' });
    await createEmployee({ name: 'Carl', team: mern, status: 'deactivated' });
    await createEmployee({ name: 'Outsider' });

    const response = await get('/team/members', lead);

    expect(
      (response.body as { data: TeamMemberDto[] }).data.map((m) => [m.name, m.status]),
    ).toEqual([
      ['Bea', 'onboarding'],
      ['Carl', 'deactivated'],
      ['Lead', 'active'],
    ]);
  });

  it('lets an Admin choose the team, and refuses a Team Lead any other team (D20)', async () => {
    const mern = await createTeam();
    const lead = await signedIn(await createEmployee({ role: 'team_lead' }));
    await createEmployee({ name: 'Ali', team: mern });

    const asAdmin = await get('/team/members', admin, { teamId: mern.id });
    const asLead = await get('/team/members', lead, { teamId: mern.id });

    expect((asAdmin.body as { data: TeamMemberDto[] }).data.map((m) => m.name)).toEqual(['Ali']);
    expect(asLead.status).toBe(403);
  });
});

describe("a member's history for their Team Lead (TL04, D01)", () => {
  it("shows only the entries the member logged in the lead's team, read-only", async () => {
    const mern = await createTeam();
    const research = await createTeam();
    const lead = await signedIn(await createEmployee({ role: 'team_lead', team: mern }));
    const ali = await createEmployee({ team: mern });
    await createEntry(ali, { date: today, description: 'In MERN' });
    await createEntry(ali, {
      date: addDays(today, -30),
      description: 'Before joining',
      teamId: research._id,
    });

    const response = await get(`/team/members/${ali.id}/entries`, lead);

    const entries = (response.body as ListResponse<LogEntryDto>).data;
    expect(entries.map((entry) => [entry.description, entry.editable])).toEqual([
      ['In MERN', false],
    ]);
  });

  it('refuses anyone who is not a current member of the team', async () => {
    const lead = await signedIn(await createEmployee({ role: 'team_lead' }));
    const outsider = await createEmployee();

    expect((await get(`/team/members/${outsider.id}/entries`, lead)).status).toBe(404);
  });
});

describe('Admin view and corrections of any entry (ADM04, ADM12, D09, D10)', () => {
  it("opens any employee's full history, whatever their team", async () => {
    const ali = await createEmployee();
    await createEntry(ali, { date: addDays(today, -40), description: 'Old work' });

    const response = await get(`/employees/${ali.id}/entries`, admin);

    expect((response.body as ListResponse<LogEntryDto>).data).toMatchObject([
      { description: 'Old work', editable: true },
    ]);
  });

  it('corrects a locked entry, recalculating hours and recording the change (D11)', async () => {
    const ali = await createEmployee({ name: 'Ali Raza' });
    const entry = await createEntry(ali, {
      date: addDays(today, -20),
      startTime: '09:00',
      endTime: '10:00',
    });

    const response = await request(t.app)
      .put(api(`/employees/${ali.id}/entries/${entry.id}`))
      .set(admin.headers)
      .send({
        date: entry.date,
        entryType: 'meeting',
        description: 'Work',
        startTime: '09:00',
        endTime: '11:30',
        status: 'completed',
      });

    expect(response.status).toBe(200);
    expect((response.body as SaveEntryResponse).data).toMatchObject({ hours: 2.5, editable: true });
    const audit = await AuditLogModel.findOne({ action: 'entry.corrected' }).lean();
    expect(audit).toMatchObject({
      actorId: admin.employee._id,
      targetType: 'entry',
      targetId: entry._id,
      before: { endTime: '10:00', hours: 1 },
      after: { endTime: '11:30', hours: 2.5 },
    });
    expect(audit?.targetLabel).toBe(`Ali Raza · ${entry.date} 09:00–11:30`);
  });

  it('still applies the time checks to corrections, but not the 7-day window (D03, D04)', async () => {
    const ali = await createEmployee();
    await createEntry(ali, { date: addDays(today, -20), startTime: '10:00', endTime: '11:00' });
    const entry = await createEntry(ali, {
      date: addDays(today, -20),
      startTime: '09:00',
      endTime: '10:00',
    });
    const body = (overrides: object) => ({
      date: entry.date,
      entryType: 'meeting',
      description: 'Work',
      startTime: '09:00',
      endTime: '10:00',
      status: 'completed',
      ...overrides,
    });
    const correct = (overrides: object) =>
      request(t.app)
        .put(api(`/employees/${ali.id}/entries/${entry.id}`))
        .set(admin.headers)
        .send(body(overrides));

    expect((await correct({ endTime: '10:30' })).body.errors).toEqual([
      { field: 'startTime', message: 'Overlaps their 10:00–11:00 entry.' },
    ]);
    expect((await correct({ date: addDays(today, 1) })).body.errors[0].field).toBe('date');
    expect((await correct({ date: addDays(today, -60) })).status).toBe(200);
  });

  it('deletes any entry, recording what was removed (D11)', async () => {
    const ali = await createEmployee();
    const entry = await createEntry(ali, { date: addDays(today, -20), description: 'Duplicate' });

    const response = await request(t.app)
      .delete(api(`/employees/${ali.id}/entries/${entry.id}`))
      .set(admin.headers);

    expect(response.status).toBe(204);
    expect(await LogEntryModel.exists({ _id: entry._id })).toBeNull();
    const audit = await AuditLogModel.findOne({ action: 'entry.deleted' }).lean();
    expect(audit).toMatchObject({ before: { description: 'Duplicate' }, after: null });
  });

  it('answers 404 when the entry belongs to someone else', async () => {
    const ali = await createEmployee();
    const sara = await createEmployee();
    const entry = await createEntry(sara, { date: today });

    const response = await request(t.app)
      .delete(api(`/employees/${ali.id}/entries/${entry.id}`))
      .set(admin.headers);

    expect(response.status).toBe(404);
  });
});

describe('Audit Log page (ADM13, D11)', () => {
  it('lists changes newest first with who, what and the values before and after', async () => {
    const ali = await createEmployee({ name: 'Ali Raza' });
    await request(t.app)
      .patch(api(`/employees/${ali.id}`))
      .set(admin.headers)
      .send({ status: 'deactivated' });
    const entry = await createEntry(ali, { date: addDays(today, -3) });
    await request(t.app)
      .delete(api(`/employees/${ali.id}/entries/${entry.id}`))
      .set(admin.headers);

    const response = await get('/audit-log', admin);

    const records = (response.body as ListResponse<AuditRecordDto>).data;
    expect(records.map((record) => record.action)).toEqual([
      'entry.deleted',
      'employee.deactivated',
    ]);
    expect(records[1]).toMatchObject({
      actor: { id: admin.employee.id, name: 'The CTO' },
      target: { type: 'employee', id: ali.id, label: 'Ali Raza' },
      before: { status: 'active' },
      after: { status: 'deactivated' },
    });
  });

  it('filters by action and date', async () => {
    const ali = await createEmployee();
    await request(t.app)
      .patch(api(`/employees/${ali.id}`))
      .set(admin.headers)
      .send({ role: 'team_lead' });
    const realToday = todayIn('Asia/Karachi');

    const byAction = await get('/audit-log', admin, { action: 'employee.role_changed' });
    const yesterday = await get('/audit-log', admin, {
      from: addDays(realToday, -1),
      to: addDays(realToday, -1),
    });

    expect(byAction.body.meta.totalItems).toBe(1);
    expect(yesterday.body.meta.totalItems).toBe(0);
  });
});
