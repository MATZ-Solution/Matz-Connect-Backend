import type { CreateEmployeeResponse, EmployeeDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuditLogModel } from '../../src/models/audit-log.model.js';
import { SessionModel } from '../../src/models/session.model.js';
import { createEmployee, createTeam, identityDetails } from '../support/factories.js';
import { api, signIn, signInAs, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
let admin: SignedInEmployee;
let teamId: string;

beforeEach(async () => {
  t = buildTestApp();
  admin = await signInAs(t, 'admin', { team: null });
  teamId = (await createTeam({ name: 'MERN' })).id;
});

const add = (body: object) =>
  request(t.app)
    .post(api('/employees'))
    .set(admin.headers)
    .send({
      name: 'Zara Malik',
      email: `zara.${Math.random().toString(36).slice(2, 8)}@matz.test`,
      role: 'employee',
      teamId,
      status: 'active',
      ...identityDetails(),
      ...body,
    });
const added = async (body: object = {}) =>
  ((await add(body).expect(201)).body as CreateEmployeeResponse).data;

describe('adding someone with their identity details (DEC-082)', () => {
  it('saves the CNIC, number and addresses in the standard form', async () => {
    const employee = await added({
      cnic: '3520298765431',
      phone: '+92 321 7654321',
      currentAddress: '  Flat 3,  Block B, Gulberg III, Lahore ',
      permanentAddress: 'Village Chak 45, Sargodha',
    });

    expect(employee).toMatchObject({
      cnic: '35202-9876543-1',
      phone: '0321-7654321',
      currentAddress: 'Flat 3, Block B, Gulberg III, Lahore',
      permanentAddress: 'Village Chak 45, Sargodha',
    });
  });

  it.each(['cnic', 'phone', 'currentAddress', 'permanentAddress'])(
    'will not add anyone without their %s',
    async (field) => {
      const response = await add({ [field]: undefined });

      expect(response.status).toBe(400);
      expect((response.body.errors as { field: string }[]).map((e) => e.field)).toContain(field);
    },
  );

  it.each(['05202-1234567-1', '35202-123456-1', '3520A-1234567-1', '35202-1234567-12'])(
    'refuses the CNIC %s',
    async (cnic) => {
      const response = await add({ cnic });

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual([
        { field: 'cnic', message: 'Enter a valid CNIC: 13 digits as 12345-1234567-1' },
      ]);
    },
  );

  it('refuses a CNIC that someone already has, saying so beside the CNIC', async () => {
    await added({ cnic: '42101-1111111-1' });

    const response = await add({ cnic: '4210111111111' });

    expect(response.status).toBe(409);
    expect(response.body.errors).toEqual([
      { field: 'cnic', message: 'Another employee already has this CNIC' },
    ]);
  });

  it('keeps an optional date of birth, and refuses one for someone under 16', async () => {
    expect((await added({ dateOfBirth: '1995-04-23' })).dateOfBirth).toBe('1995-04-23');
    expect((await added({ dateOfBirth: '' })).dateOfBirth).toBeNull();

    const tooYoung = await add({ dateOfBirth: new Date().toISOString().slice(0, 10) });
    expect(tooYoung.status).toBe(400);
    expect(tooYoung.body.errors).toEqual([
      { field: 'dateOfBirth', message: 'They must be at least 16 years old' },
    ]);
  });

  it('gives each person the next employee ID, in order', async () => {
    const first = await added();
    const second = await added();

    expect(first.employeeCode).toMatch(/^EMP\d{2,}$/);
    const number = (employee: EmployeeDto) => Number(employee.employeeCode?.slice(3));
    expect(number(second)).toBe(number(first) + 1);
  });

  it('lets the details of someone added before be filled in later, and left empty', async () => {
    const earlier = await createEmployee({
      role: 'employee',
      team: await createTeam({ name: 'AI' }),
    });

    const blank = await request(t.app)
      .patch(api(`/employees/${earlier.id}`))
      .set(admin.headers)
      .send({ name: 'Earlier Person', cnic: '', phone: null });
    expect(blank.status).toBe(200);

    const filled = await request(t.app)
      .patch(api(`/employees/${earlier.id}`))
      .set(admin.headers)
      .send({ cnic: '61101-2222222-2', phone: '03451234567' });
    expect(filled.status).toBe(200);
    expect((filled.body as { data: EmployeeDto }).data).toMatchObject({
      cnic: '61101-2222222-2',
      phone: '0345-1234567',
    });
  });
});

describe('the Admin sets a new password (DEC-082)', () => {
  const setPassword = (id: string, password: string, headers = admin.headers) =>
    request(t.app)
      .put(api(`/employees/${id}/password`))
      .set(headers)
      .send({ password });

  it('replaces the password, signs the person out everywhere and audits it', async () => {
    const person = await createEmployee({
      role: 'employee',
      team: await createTeam({ name: 'Q' }),
    });
    await signIn(t, person.email);

    await setPassword(person.id, 'Fresh-start-42').expect(204);

    expect(await SessionModel.countDocuments({ employeeId: person._id, revokedAt: null })).toBe(0);
    const login = await request(t.app)
      .post(api('/auth/login'))
      .send({ email: person.email, password: 'Fresh-start-42' });
    expect(login.status).toBe(200);
    const audit = await AuditLogModel.findOne({ action: 'employee.password_set' }).lean();
    expect(String(audit?.targetId)).toBe(person.id);
    expect(JSON.stringify(audit)).not.toContain('Fresh-start-42');
  });

  it('applies the password rules', async () => {
    const person = await createEmployee({
      role: 'employee',
      team: await createTeam({ name: 'R' }),
    });

    const response = await setPassword(person.id, 'short');

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('password');
  });

  it.each(['team_lead', 'employee'] as const)('is refused to a %s', async (role) => {
    const caller = await signInAs(t, role, { team: await createTeam({ name: `T-${role}` }) });
    const person = await createEmployee({
      role: 'employee',
      team: await createTeam({ name: `P-${role}` }),
    });

    await setPassword(person.id, 'Fresh-start-42', caller.headers).expect(403);
  });

  it('is refused for someone deactivated', async () => {
    const person = await createEmployee({
      role: 'employee',
      status: 'deactivated',
      team: await createTeam({ name: 'S' }),
    });

    await setPassword(person.id, 'Fresh-start-42').expect(422);
  });
});

describe('seeing my own personal details (DEC-086)', () => {
  const details = (headers: Record<string, string>) =>
    request(t.app).get(api('/me/details')).set(headers);

  it('gives the person their own ID and details, to read', async () => {
    const person = await signInAs(t, 'employee', { team: await createTeam({ name: 'Own' }) });
    await request(t.app)
      .patch(api(`/employees/${person.employee.id}`))
      .set(admin.headers)
      .send({ cnic: '61101-3333333-4', phone: '03111234567', dateOfBirth: '1992-06-30' })
      .expect(200);

    const response = await details(person.headers).expect(200);

    expect(response.body.data).toEqual({
      employeeCode: expect.stringMatching(/^EMP\d{2,}$/),
      cnic: '61101-3333333-4',
      phone: '0311-1234567',
      currentAddress: null,
      permanentAddress: null,
      dateOfBirth: '1992-06-30',
    });
  });

  it('needs sign-in', async () => {
    await request(t.app).get(api('/me/details')).expect(401);
  });

  it('cannot be changed by the person: there is no way to write it', async () => {
    const person = await signInAs(t, 'employee', { team: await createTeam({ name: 'RO' }) });

    const response = await request(t.app)
      .patch(api('/me/details'))
      .set(person.headers)
      .send({ cnic: '61101-3333333-4' });

    expect(response.status).toBe(404);
  });
});
