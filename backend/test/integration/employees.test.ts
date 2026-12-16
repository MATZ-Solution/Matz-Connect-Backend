import {
  todayIn,
  type AccountLinkResultDto,
  type CreateEmployeeResponse,
  type EmployeeDto,
  type ListResponse,
} from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuditLogModel } from '../../src/models/audit-log.model.js';
import { EmployeeModel } from '../../src/models/employee.model.js';
import {
  DEFAULT_PASSWORD,
  createEmployee,
  createTeam,
  identityDetails,
} from '../support/factories.js';
import {
  api,
  bearer,
  signIn,
  signInAs,
  tokenFromEmail,
  type SignedInEmployee,
} from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

const HOUR = 60 * 60_000;

useTestDatabase();

let t: TestApp;
let admin: SignedInEmployee;
beforeEach(async () => {
  t = buildTestApp();
  admin = await signInAs(t, 'admin');
});

const addEmployee = (body: object) =>
  request(t.app)
    .post(api('/employees'))
    .set(admin.headers)
    .send({ ...identityDetails(), ...body });

const patchEmployee = (id: string, body: object, headers = admin.headers) =>
  request(t.app)
    .patch(api(`/employees/${id}`))
    .set(headers)
    .send(body);

const setPassword = (token: string, password: string) =>
  request(t.app).post(api('/auth/password/set')).send({ token, password });

describe('adding an employee (ADM05)', () => {
  it('creates the employee and emails a 72-hour invitation to set their own password', async () => {
    const team = await createTeam({ name: 'Research' });

    const response = await addEmployee({
      name: 'Zara Malik',
      email: 'Zara.Malik@MATZ.test',
      role: 'employee',
      teamId: team.id,
      status: 'onboarding',
      joinedAt: '2026-09-22',
    });

    expect(response.status).toBe(201);
    const body = response.body as CreateEmployeeResponse;
    expect(body.data).toMatchObject({
      name: 'Zara Malik',
      email: 'zara.malik@matz.test',
      role: 'employee',
      status: 'onboarding',
      team: { id: team.id, name: 'Research' },
      joinedAt: '2026-09-22',
      invitationPending: true,
    });
    expect(body.meta.invitation).toEqual({ purpose: 'invite', emailSent: true });

    const invitation = t.mailer.lastTo('zara.malik@matz.test');
    expect(invitation?.text).toContain(`${t.config.app.origin}/welcome#token=`);
    const token = tokenFromEmail(invitation?.text);
    expect((await setPassword(token, 'zara-chose-this-1')).status).toBe(204);
    const session = await signIn(t, 'zara.malik@matz.test', 'zara-chose-this-1');
    expect(session.user.status).toBe('onboarding');
  });

  it('refuses a full name with numbers or symbols, when adding and when editing (DEC-071)', async () => {
    const team = await createTeam();
    const details = {
      email: 'name.check@matz.test',
      role: 'employee',
      teamId: team.id,
      status: 'active',
    };

    const added = await addEmployee({ ...details, name: 'Ali 2 @home' });

    expect(added.status).toBe(400);
    expect(added.body).toMatchObject({ errors: [{ field: 'name' }] });
    const person = await createEmployee({ name: 'Ali Raza' });
    expect((await patchEmployee(person.id, { name: 'R2D2' })).status).toBe(400);
    expect((await patchEmployee(person.id, { name: "Ali O'Raza-Khan Jr." })).status).toBe(200);
  });

  it('never lets the Admin set or see the password (D06)', async () => {
    const team = await createTeam();
    const response = await addEmployee({
      name: 'Omar',
      email: 'omar@matz.test',
      role: 'employee',
      teamId: team.id,
      status: 'active',
      password: 'admin-chosen-password-1',
    });

    expect(response.status).toBe(201);
    expect(JSON.stringify(response.body)).not.toMatch(/password/i);
    const stored = await EmployeeModel.findOne({ email: 'omar@matz.test' }).select('+passwordHash');
    expect(stored?.passwordHash).toBeNull();
  });

  it('expires the invitation after 72 hours', async () => {
    const team = await createTeam();
    await addEmployee({
      name: 'Late Larry',
      email: 'larry@matz.test',
      role: 'employee',
      teamId: team.id,
      status: 'active',
    });
    const token = tokenFromEmail(t.mailer.lastTo('larry@matz.test')?.text);

    t.clock.advance(72 * HOUR + 1000);

    expect((await setPassword(token, 'too-late-now-1')).body.code).toBe('INVALID_OR_EXPIRED_LINK');
  });

  it('defaults the joined date to today in the company timezone (D05)', async () => {
    const team = await createTeam();
    const response = await addEmployee({
      name: 'Ali',
      email: 'ali@matz.test',
      role: 'employee',
      teamId: team.id,
      status: 'active',
    });
    expect(response.body.data.joinedAt).toBe(todayIn('Asia/Karachi', t.clock.now()));
  });

  it('refuses an email that is already registered, ignoring letter case (D08)', async () => {
    const team = await createTeam();
    await createEmployee({ email: 'sara@matz.test' });

    const response = await addEmployee({
      name: 'Sara Second',
      email: 'SARA@matz.test',
      role: 'employee',
      teamId: team.id,
      status: 'active',
    });

    expect(response.status).toBe(409);
    expect(response.body.errors).toEqual([{ field: 'email', message: 'Already in use' }]);
  });

  it('requires a team for employees but not for admins (D20)', async () => {
    const withoutTeam = {
      name: 'No Team',
      email: 'no.team@matz.test',
      teamId: null,
      status: 'active',
    };

    const employee = await addEmployee({ ...withoutTeam, role: 'employee' });
    const newAdmin = await addEmployee({ ...withoutTeam, role: 'admin' });

    expect(employee.status).toBe(400);
    expect(employee.body.errors).toEqual([
      { field: 'teamId', message: 'Choose a team for this role' },
    ]);
    expect(newAdmin.status).toBe(201);
  });

  it('keeps the new employee when the invitation email fails, and says so (ERR11)', async () => {
    const team = await createTeam();
    t.mailer.failNextSends = true;

    const response = await addEmployee({
      name: 'Unlucky',
      email: 'unlucky@matz.test',
      role: 'employee',
      teamId: team.id,
      status: 'active',
    });

    expect(response.status).toBe(201);
    expect((response.body as CreateEmployeeResponse).meta.invitation.emailSent).toBe(false);
    expect(await EmployeeModel.exists({ email: 'unlucky@matz.test' })).not.toBeNull();
  });

  it('is visible in the list straight away (Section 6)', async () => {
    const team = await createTeam();
    await addEmployee({
      name: 'Visible Vera',
      email: 'vera@matz.test',
      role: 'team_lead',
      teamId: team.id,
      status: 'active',
    });

    const response = await request(t.app)
      .get(api('/employees'))
      .query({ q: 'vera' })
      .set(admin.headers);

    expect(
      (response.body as ListResponse<EmployeeDto>).data.map((employee) => employee.name),
    ).toEqual(['Visible Vera']);
  });
});

describe('listing employees', () => {
  it('filters by role, status and team, and sorts by name', async () => {
    const research = await createTeam();
    await createEmployee({ name: 'Bushra', team: research });
    await createEmployee({ name: 'Ahmed', team: research });
    await createEmployee({ name: 'Danish', team: research, status: 'deactivated' });
    await createEmployee({ name: 'Elsewhere', role: 'team_lead' });

    const response = await request(t.app)
      .get(api('/employees'))
      .query({ teamId: research.id, status: 'active', role: 'employee', sort: 'name' })
      .set(admin.headers);

    const names = (response.body as ListResponse<EmployeeDto>).data.map(
      (employee) => employee.name,
    );
    expect(names).toEqual(['Ahmed', 'Bushra']);
  });

  it('opens one employee, and answers 404 for an unknown id', async () => {
    const employee = await createEmployee({ name: 'Fatima' });

    const found = await request(t.app)
      .get(api(`/employees/${employee.id}`))
      .set(admin.headers);
    const missing = await request(t.app)
      .get(api('/employees/64b7f0c2a1b2c3d4e5f60718'))
      .set(admin.headers);

    expect(found.body.data).toMatchObject({
      id: employee.id,
      name: 'Fatima',
      invitationPending: false,
    });
    expect(missing.status).toBe(404);
  });
});

describe('editing an employee (ADM06)', () => {
  it('updates details without touching the audit log', async () => {
    const employee = await createEmployee({ name: 'Hasan' });

    const response = await patchEmployee(employee.id, { name: 'Hassan', joinedAt: '2026-08-01' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ name: 'Hassan', joinedAt: '2026-08-01' });
    expect(await AuditLogModel.countDocuments()).toBe(0);
  });

  it("changes an employee's email, which is their sign-in username from then on (Section 5)", async () => {
    const employee = await createEmployee({ email: 'old.address@matz.test' });

    const response = await patchEmployee(employee.id, { email: 'new.address@matz.test' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ email: 'new.address@matz.test' });
    const oldLogin = await request(t.app)
      .post(api('/auth/login'))
      .send({ email: 'old.address@matz.test', password: DEFAULT_PASSWORD });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(t.app)
      .post(api('/auth/login'))
      .send({ email: 'new.address@matz.test', password: DEFAULT_PASSWORD });
    expect(newLogin.status).toBe(200);
  });

  it("refuses to change an employee's email to one already in use, ignoring letter case", async () => {
    await createEmployee({ email: 'taken@matz.test' });
    const employee = await createEmployee({ email: 'free@matz.test' });

    const response = await patchEmployee(employee.id, { email: 'TAKEN@matz.test' });

    expect(response.status).toBe(409);
    expect(response.body.errors).toEqual([{ field: 'email', message: 'Already in use' }]);
    expect((await EmployeeModel.findById(employee.id))?.email).toBe('free@matz.test');
  });

  it('promotes to Team Lead, audits the change, and applies it on the next request', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);

    const response = await patchEmployee(employee.id, { role: 'team_lead' });

    expect(response.status).toBe(200);
    const me = await request(t.app).get(api('/auth/me')).set(bearer(session.accessToken));
    expect(me.body.data.role).toBe('team_lead');
    const audit = await AuditLogModel.findOne({ action: 'employee.role_changed' }).lean();
    expect(audit).toMatchObject({
      actorId: admin.employee._id,
      targetType: 'employee',
      targetId: employee._id,
      before: { role: 'employee' },
      after: { role: 'team_lead' },
    });
  });

  it('moves an employee to another team, audited with the team names', async () => {
    const from = await createTeam({ name: 'Research' });
    const to = await createTeam({ name: 'Marketing' });
    const employee = await createEmployee({ team: from });

    const response = await patchEmployee(employee.id, { teamId: to.id });

    expect(response.body.data.team).toEqual({ id: to.id, name: 'Marketing' });
    const audit = await AuditLogModel.findOne({ action: 'employee.team_changed' }).lean();
    expect(audit?.before).toEqual({ teamId: from.id, teamName: 'Research' });
    expect(audit?.after).toEqual({ teamId: to.id, teamName: 'Marketing' });
  });

  it('refuses to move an employee into an inactive team', async () => {
    const employee = await createEmployee();
    const closed = await createTeam({ status: 'inactive' });

    const response = await patchEmployee(employee.id, { teamId: closed.id });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([{ field: 'teamId', message: 'Choose an active team' }]);
  });

  it('requires a team when an admin is changed to a role that needs one (D20)', async () => {
    const otherAdmin = await createEmployee({ role: 'admin' });

    const response = await patchEmployee(otherAdmin.id, { role: 'employee' });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'teamId', message: 'Choose a team for this role' },
    ]);
  });

  it('refuses to demote the last active Admin (D21)', async () => {
    const response = await patchEmployee(admin.employee.id, {
      role: 'team_lead',
      teamId: (await createTeam()).id,
    });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('LAST_ADMIN');
  });

  it('lets an Admin demote themself when another Admin remains', async () => {
    await createEmployee({ role: 'admin' });
    const response = await patchEmployee(admin.employee.id, {
      role: 'team_lead',
      teamId: (await createTeam()).id,
    });
    expect(response.status).toBe(200);
  });
});

describe('deactivating and reactivating (ADM07)', () => {
  it('deactivates: the session stops at once, login is refused, history is kept, and it is audited', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);

    const response = await patchEmployee(employee.id, { status: 'deactivated' });

    expect(response.status).toBe(200);
    expect(
      (await request(t.app).get(api('/auth/me')).set(bearer(session.accessToken))).status,
    ).toBe(401);
    expect(
      (await request(t.app).post(api('/auth/refresh')).set('Cookie', session.refreshCookie)).status,
    ).toBe(401);
    expect(
      (
        await request(t.app)
          .post(api('/auth/login'))
          .send({ email: employee.email, password: DEFAULT_PASSWORD })
      ).status,
    ).toBe(401);
    expect(await EmployeeModel.exists({ _id: employee._id })).not.toBeNull();
    const audit = await AuditLogModel.findOne({ action: 'employee.deactivated' }).lean();
    expect(audit).toMatchObject({ before: { status: 'active' }, after: { status: 'deactivated' } });
  });

  it('reactivates, audited, and the employee can sign in again', async () => {
    const employee = await createEmployee({ status: 'deactivated' });

    const response = await patchEmployee(employee.id, { status: 'active' });

    expect(response.status).toBe(200);
    expect(await AuditLogModel.countDocuments({ action: 'employee.reactivated' })).toBe(1);
    await signIn(t, employee.email);
  });

  it('will not reactivate into an inactive team; the Admin must choose another team', async () => {
    const closed = await createTeam({ status: 'inactive' });
    const employee = await createEmployee({ team: closed, status: 'deactivated' });

    const refused = await patchEmployee(employee.id, { status: 'active' });
    const moved = await patchEmployee(employee.id, {
      status: 'active',
      teamId: (await createTeam()).id,
    });

    expect(refused.status).toBe(400);
    expect(refused.body.errors[0].field).toBe('teamId');
    expect(moved.status).toBe(200);
  });

  it('stops Admins deactivating their own account (D21)', async () => {
    const response = await patchEmployee(admin.employee.id, { status: 'deactivated' });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('CANNOT_DEACTIVATE_SELF');
  });

  it('never leaves the system without an active Admin, even when two Admins act at once (D21)', async () => {
    const second = await signInAs(t, 'admin');

    const results = await Promise.all([
      patchEmployee(second.employee.id, { status: 'deactivated' }, admin.headers),
      patchEmployee(admin.employee.id, { status: 'deactivated' }, second.headers),
    ]);

    // Exactly one request wins. The other is refused either by the last-Admin rule (422) or,
    // if it arrives after the winner commits, because its caller is no longer active (401).
    const statuses = results.map((result) => result.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(1);
    expect(statuses.find((status) => status !== 200)).toBeOneOf([401, 422]);
    expect(
      await EmployeeModel.countDocuments({ role: 'admin', status: { $ne: 'deactivated' } }),
    ).toBe(1);
  });
});

describe('sending a password link (ADM08)', () => {
  const sendLink = (id: string) =>
    request(t.app)
      .post(api(`/employees/${id}/password-link`))
      .set(admin.headers);

  it('emails a 1-hour reset link to an employee who has a password, and audits it', async () => {
    const employee = await createEmployee();

    const response = await sendLink(employee.id);

    expect(response.status).toBe(200);
    expect((response.body as { data: AccountLinkResultDto }).data).toEqual({
      purpose: 'reset',
      emailSent: true,
    });
    expect(t.mailer.lastTo(employee.email)?.text).toContain('/reset-password#token=');
    const audit = await AuditLogModel.findOne({ action: 'employee.password_reset_sent' }).lean();
    expect(audit).toMatchObject({ actorId: admin.employee._id, targetId: employee._id });
  });

  it('resends the invitation to an employee who never set a password', async () => {
    const employee = await createEmployee({ password: null });

    const response = await sendLink(employee.id);

    expect(response.body.data).toEqual({ purpose: 'invite', emailSent: true });
    expect(t.mailer.lastTo(employee.email)?.text).toContain('/welcome#token=');
  });

  it('makes earlier links stop working', async () => {
    const employee = await createEmployee();
    await sendLink(employee.id);
    const first = tokenFromEmail(t.mailer.lastTo(employee.email)?.text);
    await sendLink(employee.id);

    expect((await setPassword(first, 'first-link-password-1')).status).toBe(400);
    const latest = tokenFromEmail(t.mailer.lastTo(employee.email)?.text);
    expect((await setPassword(latest, 'latest-link-password-1')).status).toBe(204);
  });

  it('refuses to send a link to a deactivated employee', async () => {
    const employee = await createEmployee({ status: 'deactivated' });

    const response = await sendLink(employee.id);

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('EMPLOYEE_DEACTIVATED');
  });

  it('reports a failed email so the Admin can try again (ERR11)', async () => {
    const employee = await createEmployee();
    t.mailer.failNextSends = true;

    const response = await sendLink(employee.id);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ purpose: 'reset', emailSent: false });
  });
});

describe('the audit log', () => {
  it('cannot be edited or deleted through the application (D11)', async () => {
    const employee = await createEmployee();
    await patchEmployee(employee.id, { status: 'deactivated' });

    await expect(AuditLogModel.updateMany({}, { action: 'tampered' })).rejects.toThrow(
      /cannot be changed/,
    );
    await expect(AuditLogModel.deleteMany({})).rejects.toThrow(/cannot be changed/);
    expect(await AuditLogModel.countDocuments({ action: 'employee.deactivated' })).toBe(1);
  });
});
