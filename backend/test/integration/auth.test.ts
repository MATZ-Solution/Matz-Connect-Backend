import { PERMISSIONS, type AuthSessionDto, type CurrentUserDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccountTokenModel } from '../../src/models/account-token.model.js';
import { REFRESH_COOKIE_NAME } from '../../src/utils/refresh-cookie.js';
import { EmployeeModel } from '../../src/models/employee.model.js';
import { DEFAULT_PASSWORD, createEmployee } from '../support/factories.js';
import { api, bearer, refreshCookieFrom, signIn, tokenFromEmail } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

const MINUTE = 60_000;
const INCORRECT = 'Email or password is incorrect.';

useTestDatabase();

let t: TestApp;
beforeEach(() => {
  t = buildTestApp();
});

const login = (email: string, password: string) =>
  request(t.app).post(api('/auth/login')).send({ email, password });

const refresh = (cookie?: string) => {
  const call = request(t.app).post(api('/auth/refresh'));
  return cookie ? call.set('Cookie', cookie) : call;
};

const me = (accessToken: string) => request(t.app).get(api('/auth/me')).set(bearer(accessToken));

describe('POST /auth/login (EMP01, D07, D08)', () => {
  it('signs in with a valid email and password and returns the user with their permissions', async () => {
    const employee = await createEmployee({ role: 'team_lead', name: 'Sana Iqbal' });

    const response = await login(employee.email, DEFAULT_PASSWORD);

    const body = (response.body as { data: AuthSessionDto }).data;
    expect(body.accessToken).toEqual(expect.any(String));
    expect(body.expiresIn).toBe(15 * 60);
    expect(body.user).toMatchObject({ name: 'Sana Iqbal', role: 'team_lead', status: 'active' });
    expect(body.user.permissions).toContain(PERMISSIONS.TEAM_DASHBOARD_VIEW);
    expect(body.user.permissions).not.toContain(PERMISSIONS.EMPLOYEES_MANAGE);
  });

  it('sets the refresh token only in a Secure-ready, HTTP-only, SameSite=Strict cookie (CI02)', async () => {
    const employee = await createEmployee();

    const response = await login(employee.email, DEFAULT_PASSWORD);

    const cookie = (response.headers['set-cookie'] as unknown as string[]).find((value) =>
      value.startsWith(`${REFRESH_COOKIE_NAME}=`),
    );
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/i);
    expect(JSON.stringify(response.body)).not.toContain('refreshToken');
  });

  it('ignores letter case in the email address', async () => {
    const employee = await createEmployee({ email: 'hamza.ali@matz.test' });
    expect((await login('Hamza.Ali@MATZ.test', DEFAULT_PASSWORD)).status).toBe(200);
    expect(employee.email).toBe('hamza.ali@matz.test');
  });

  it('refuses a wrong password without saying which field was wrong (ERR02)', async () => {
    const employee = await createEmployee();

    const response = await login(employee.email, 'wrong-password');

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ code: 'INVALID_CREDENTIALS', detail: INCORRECT });
  });

  it('answers an unknown email exactly like a wrong password (D08)', async () => {
    const employee = await createEmployee();
    const wrongPassword = await login(employee.email, 'wrong-password');

    const unknownEmail = await login('nobody@matz.test', 'wrong-password');

    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body).toEqual({ ...wrongPassword.body, referenceId: expect.any(String) });
  });

  it('refuses a deactivated employee even with the right password (EMP01)', async () => {
    const employee = await createEmployee({ status: 'deactivated' });

    const response = await login(employee.email, DEFAULT_PASSWORD);

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ code: 'INVALID_CREDENTIALS', detail: INCORRECT });
  });

  it('refuses an invited employee who has not set a password yet', async () => {
    const employee = await createEmployee({ password: null });
    expect((await login(employee.email, '')).status).toBe(400);
    expect((await login(employee.email, 'anything-at-all')).status).toBe(401);
  });

  it('locks the account for 15 minutes after 5 failed attempts within 15 minutes (ERR03)', async () => {
    const employee = await createEmployee();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await login(employee.email, 'wrong-password')).status).toBe(401);
    }

    const locked = await login(employee.email, DEFAULT_PASSWORD);

    expect(locked.status).toBe(429);
    expect(locked.body).toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
      detail: 'Too many attempts. Try again in 15 minutes.',
    });
    expect(Number(locked.headers['retry-after'])).toBe(15 * 60);

    t.clock.advance(15 * MINUTE + 1);
    expect((await login(employee.email, DEFAULT_PASSWORD)).status).toBe(200);
  });

  it('does not count failures older than the 15-minute window', async () => {
    const employee = await createEmployee();
    for (let attempt = 0; attempt < 4; attempt += 1) await login(employee.email, 'wrong');
    t.clock.advance(16 * MINUTE);
    for (let attempt = 0; attempt < 4; attempt += 1) await login(employee.email, 'wrong');

    expect((await login(employee.email, DEFAULT_PASSWORD)).status).toBe(200);
  });

  it('clears the failure count after a successful sign-in', async () => {
    const employee = await createEmployee();
    for (let attempt = 0; attempt < 4; attempt += 1) await login(employee.email, 'wrong');
    await login(employee.email, DEFAULT_PASSWORD);
    for (let attempt = 0; attempt < 4; attempt += 1) await login(employee.email, 'wrong');

    expect((await login(employee.email, DEFAULT_PASSWORD)).status).toBe(200);
  });

  it('locks unknown emails the same way, so lockout does not reveal which accounts exist', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) await login('ghost@matz.test', 'wrong');
    expect((await login('ghost@matz.test', 'wrong')).status).toBe(429);
  });

  it('rejects a MongoDB operator in place of the email (NFR09)', async () => {
    const response = await request(t.app)
      .post(api('/auth/login'))
      .send({ email: { $gt: '' }, password: 'x' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
  });
});

describe('GET /auth/me and the access token (D07)', () => {
  it('returns the signed-in user', async () => {
    const employee = await createEmployee({ name: 'Bilal Ahmed' });
    const { accessToken } = await signIn(t, employee.email);

    const response = await me(accessToken);

    expect(response.status).toBe(200);
    expect((response.body as { data: CurrentUserDto }).data).toMatchObject({
      id: employee.id,
      name: 'Bilal Ahmed',
      email: employee.email,
      role: 'employee',
    });
  });

  it('refuses a request with no token', async () => {
    const response = await request(t.app).get(api('/auth/me'));
    expect(response.status).toBe(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
  });

  it('refuses a forged token', async () => {
    const response = await me('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.forged-signature');
    expect(response.status).toBe(401);
  });

  it('reports an expired access token after 15 minutes so the app can refresh it (ERR04)', async () => {
    const employee = await createEmployee();
    const { accessToken } = await signIn(t, employee.email);

    t.clock.advance(15 * MINUTE + 1000);
    const response = await me(accessToken);

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('TOKEN_EXPIRED');
  });

  it('re-checks the account on every request, so deactivation applies immediately', async () => {
    const employee = await createEmployee();
    const { accessToken } = await signIn(t, employee.email);

    await EmployeeModel.updateOne({ _id: employee._id }, { status: 'deactivated' });

    expect((await me(accessToken)).status).toBe(401);
  });
});

describe('POST /auth/refresh (D07)', () => {
  it('issues a new access token and replaces the refresh token', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);

    const response = await refresh(session.refreshCookie);

    expect(response.status).toBe(200);
    expect((response.body as { data: AuthSessionDto }).data.user.id).toBe(employee.id);
    const rotated = refreshCookieFrom(response);
    expect(rotated).toBeDefined();
    expect(rotated).not.toBe(session.refreshCookie);
    expect((await me((response.body as { data: AuthSessionDto }).data.accessToken)).status).toBe(
      200,
    );
  });

  it('refuses a request without a refresh cookie', async () => {
    const response = await refresh();
    expect(response.status).toBe(401);
  });

  it('tolerates a second tab refreshing with the old token within the grace period', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);
    const first = await refresh(session.refreshCookie);

    const second = await refresh(session.refreshCookie);

    expect(second.status).toBe(200);
    expect(refreshCookieFrom(second)).toBeUndefined();
    expect((await refresh(refreshCookieFrom(first))).status).toBe(200);
  });

  it('treats reuse of an old refresh token as theft and ends the session', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);
    const rotated = await refresh(session.refreshCookie);
    t.clock.advance(MINUTE);

    const replay = await refresh(session.refreshCookie);

    expect(replay.status).toBe(401);
    expect((await refresh(refreshCookieFrom(rotated))).status).toBe(401);
    expect((await me((rotated.body as { data: AuthSessionDto }).data.accessToken)).status).toBe(
      401,
    );
  });

  it('expires the refresh token after 7 days without use', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);

    t.clock.advance(7 * 24 * 60 * MINUTE + 1000);

    expect((await refresh(session.refreshCookie)).status).toBe(401);
  });

  it('refuses to refresh for an account that has been deactivated (ERR05)', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);
    await EmployeeModel.updateOne({ _id: employee._id }, { status: 'deactivated' });

    expect((await refresh(session.refreshCookie)).status).toBe(401);
  });
});

describe('POST /auth/logout (EMP16)', () => {
  it('ends the session: the refresh and access tokens stop working and the cookie is cleared', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);

    const response = await request(t.app)
      .post(api('/auth/logout'))
      .set('Cookie', session.refreshCookie);

    expect(response.status).toBe(204);
    const cleared = (response.headers['set-cookie'] as unknown as string[]).find((value) =>
      value.startsWith(`${REFRESH_COOKIE_NAME}=`),
    );
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await refresh(session.refreshCookie)).status).toBe(401);
    expect((await me(session.accessToken)).status).toBe(401);
  });

  it('succeeds even when there is no session to end', async () => {
    expect((await request(t.app).post(api('/auth/logout'))).status).toBe(204);
  });

  it('only ends the session it was called from', async () => {
    const employee = await createEmployee();
    const laptop = await signIn(t, employee.email);
    const phone = await signIn(t, employee.email);

    await request(t.app).post(api('/auth/logout')).set('Cookie', laptop.refreshCookie);

    expect((await me(phone.accessToken)).status).toBe(200);
  });
});

describe('forgotten passwords (EMP02, D06, D08)', () => {
  const forgot = (email: string) =>
    request(t.app).post(api('/auth/password/forgot')).send({ email });
  const setPassword = (token: string, password: string) =>
    request(t.app).post(api('/auth/password/set')).send({ token, password });

  it('emails a single-use reset link that lets the employee choose a new password', async () => {
    const employee = await createEmployee();

    const response = await forgot(employee.email);

    expect(response.status).toBe(202);
    const email = t.mailer.lastTo(employee.email);
    expect(email?.subject).toMatch(/reset/i);
    expect(email?.text).toContain(`${t.config.app.origin}/reset-password#token=`);
    const token = tokenFromEmail(email?.text);

    expect((await setPassword(token, 'my-new-password-1')).status).toBe(204);
    expect((await login(employee.email, 'my-new-password-1')).status).toBe(200);
    expect((await login(employee.email, DEFAULT_PASSWORD)).status).toBe(401);

    const reused = await setPassword(token, 'another-password-1');
    expect(reused.status).toBe(400);
    expect(reused.body.code).toBe('INVALID_OR_EXPIRED_LINK');
  });

  it('hands the reset email to the background runner, so the reply need not wait for it', async () => {
    const handedOver: Promise<unknown>[] = [];
    t = buildTestApp({}, (task) => {
      handedOver.push(task);
      return Promise.resolve();
    });
    const employee = await createEmployee();

    expect((await forgot(employee.email)).status).toBe(202);
    expect((await forgot('nobody@matz.test')).status).toBe(202);

    expect(handedOver).toHaveLength(1);
    await Promise.all(handedOver);
    expect(t.mailer.lastTo(employee.email)?.subject).toMatch(/reset/i);
  });

  it('holds the reply until the email is sent when the runner has to (no waitUntil)', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    t = buildTestApp({}, async (task) => {
      await gate;
      await task;
    });
    const employee = await createEmployee();

    let replied = false;
    const pending = forgot(employee.email).then(() => (replied = true));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(replied).toBe(false);

    release();
    await pending;
    expect(t.mailer.lastTo(employee.email)).toBeDefined();
  });

  it('gives the same response for an unregistered email and sends nothing', async () => {
    const employee = await createEmployee();
    const registered = await forgot(employee.email);

    const unregistered = await forgot('nobody@matz.test');

    expect(unregistered.status).toBe(registered.status);
    expect(unregistered.body).toEqual(registered.body);
    expect(t.mailer.lastTo('nobody@matz.test')).toBeUndefined();
  });

  it('sends nothing to a deactivated employee', async () => {
    const employee = await createEmployee({ status: 'deactivated' });
    expect((await forgot(employee.email)).status).toBe(202);
    expect(t.mailer.sent).toHaveLength(0);
  });

  it('expires the reset link after 1 hour', async () => {
    const employee = await createEmployee();
    await forgot(employee.email);
    const token = tokenFromEmail(t.mailer.lastTo(employee.email)?.text);

    t.clock.advance(60 * MINUTE + 1000);

    expect((await setPassword(token, 'my-new-password-1')).body.code).toBe(
      'INVALID_OR_EXPIRED_LINK',
    );
  });

  it('ends every existing session once the password changes', async () => {
    const employee = await createEmployee();
    const session = await signIn(t, employee.email);
    await forgot(employee.email);

    await setPassword(tokenFromEmail(t.mailer.lastTo(employee.email)?.text), 'my-new-password-1');

    expect((await me(session.accessToken)).status).toBe(401);
    expect((await refresh(session.refreshCookie)).status).toBe(401);
  });

  it('applies the password rules to the new password (D08)', async () => {
    const employee = await createEmployee();
    await forgot(employee.email);

    const response = await setPassword(
      tokenFromEmail(t.mailer.lastTo(employee.email)?.text),
      'short',
    );

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'password', message: 'Needs 8 or more characters, a number and a symbol' },
    ]);
  });

  it('never stores the reset token itself, only its hash (DR06)', async () => {
    const employee = await createEmployee();
    await forgot(employee.email);
    const token = tokenFromEmail(t.mailer.lastTo(employee.email)?.text);

    const stored = await AccountTokenModel.find().lean();

    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(token);
  });
});

describe('auth rate limiting (NFR09)', () => {
  it('refuses further sign-in requests from one address once the limit is reached', async () => {
    const limited = buildTestApp({ AUTH_RATE_LIMIT_MAX: '3' });
    const send = () =>
      request(limited.app).post(api('/auth/login')).send({ email: 'a@matz.test', password: 'x' });

    for (let attempt = 0; attempt < 3; attempt += 1) expect((await send()).status).toBe(401);
    const response = await send();

    expect(response.status).toBe(429);
    expect(response.body.code).toBe('RATE_LIMITED');
  });
});
