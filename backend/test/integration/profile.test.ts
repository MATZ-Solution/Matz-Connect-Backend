import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { EmployeeModel } from '../../src/models/employee.model.js';
import { DEFAULT_PASSWORD, createEmployee } from '../support/factories.js';
import { api, bearer, signIn } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
beforeEach(() => {
  t = buildTestApp();
});

const changePassword = (accessToken: string, body: object) =>
  request(t.app).post(api('/me/password')).set(bearer(accessToken)).send(body);

const login = (email: string, password: string) =>
  request(t.app).post(api('/auth/login')).send({ email, password });

describe('My Profile (EMP03)', () => {
  it('shows my name, email, team and role', async () => {
    const employee = await createEmployee({ name: 'Iqra Shah', role: 'team_lead' });
    const { accessToken } = await signIn(t, employee.email);

    const response = await request(t.app).get(api('/auth/me')).set(bearer(accessToken));

    expect(response.body.data).toMatchObject({
      name: 'Iqra Shah',
      email: employee.email,
      role: 'team_lead',
      team: { id: employee.teamId?.toString() },
    });
  });
});

describe('changing my password (EMP04)', () => {
  it('needs the current password', async () => {
    const employee = await createEmployee();
    const { accessToken } = await signIn(t, employee.email);

    const response = await changePassword(accessToken, {
      currentPassword: 'not-my-password',
      newPassword: 'a-brand-new-password-1',
    });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  });

  it('applies the password rules to the new password (D08)', async () => {
    const employee = await createEmployee();
    const { accessToken } = await signIn(t, employee.email);

    const response = await changePassword(accessToken, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: 'short',
    });

    expect(response.body.errors).toEqual([
      { field: 'newPassword', message: 'Needs 8 or more characters, a number and a symbol' },
    ]);
  });

  it('switches to the new password and signs out my other devices, keeping this one', async () => {
    const employee = await createEmployee();
    const thisDevice = await signIn(t, employee.email);
    const otherDevice = await signIn(t, employee.email);

    const response = await changePassword(thisDevice.accessToken, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: 'a-brand-new-password-1',
    });

    expect(response.status).toBe(204);
    expect((await login(employee.email, DEFAULT_PASSWORD)).status).toBe(401);
    expect((await login(employee.email, 'a-brand-new-password-1')).status).toBe(200);
    const me = (token: string) => request(t.app).get(api('/auth/me')).set(bearer(token));
    expect((await me(thisDevice.accessToken)).status).toBe(200);
    expect((await me(otherDevice.accessToken)).status).toBe(401);
  });

  it('stores the new password only as a bcrypt hash, never as text (EMP04, NFR06)', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);

    await changePassword(session.accessToken, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: 'a-brand-new-password-1',
    });

    const stored = await EmployeeModel.findById(employee._id).select('+passwordHash').lean();
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$\d{2}\$.{53}$/);
    expect(stored?.passwordHash).not.toContain('a-brand-new-password-1');
  });

  it('locks further attempts after repeated wrong current passwords (D08)', async () => {
    const employee = await createEmployee();
    const { accessToken } = await signIn(t, employee.email);
    const wrong = { currentPassword: 'wrong-password', newPassword: 'a-brand-new-password-1' };
    for (let attempt = 0; attempt < 5; attempt += 1) await changePassword(accessToken, wrong);

    const response = await changePassword(accessToken, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: 'a-brand-new-password-1',
    });

    expect(response.status).toBe(429);
    expect(response.body.code).toBe('TOO_MANY_ATTEMPTS');
  });
});
