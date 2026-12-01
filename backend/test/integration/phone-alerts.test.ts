import { todayIn, type PushKeyDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { PushSubscriptionModel } from '../../src/models/push-subscription.model.js';
import { EmployeeModel } from '../../src/models/employee.model.js';
import { createTeam } from '../support/factories.js';
import { api, signInAs, type SignedInEmployee } from '../support/http.js';
import {
  RecordingPushGateway,
  awaitBackground,
  buildTestApp,
  useTestDatabase,
  type TestApp,
} from '../support/test-app.js';

useTestDatabase();

const KEYS = {
  p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
  auth: 'tBHItJI5svbpez7KI4CCXg',
};
const PHONE = 'https://fcm.googleapis.com/fcm/send/admin-phone';
const OTHER_PHONE = 'https://fcm.googleapis.com/fcm/send/admin-tablet';
const MINUTE_MS = 60_000;

let t: TestApp;
let push: RecordingPushGateway;
let admin: SignedInEmployee;
let lead: SignedInEmployee;
let ali: SignedInEmployee;
let sana: SignedInEmployee;
let today: string;
let nextSlot = 0;

beforeEach(async () => {
  push = new RecordingPushGateway();
  // The clock moves by minutes in some tests, so a sign-in has to outlast that.
  t = buildTestApp({ ACCESS_TOKEN_TTL_MINUTES: '120' }, awaitBackground, push);
  const team = await createTeam({ name: 'MERN Stack' });
  admin = await signInAs(t, 'admin', { team: null });
  lead = await signInAs(t, 'team_lead', { team });
  ali = await signInAs(t, 'employee', { team });
  sana = await signInAs(t, 'employee', { team });
  today = todayIn('Asia/Karachi', t.clock.now());
  nextSlot = 0;
});

/** Each log gets its own hour, so none of them overlap. */
const log = (who: SignedInEmployee, description = 'Planning the release') => {
  const hour = String(8 + nextSlot).padStart(2, '0');
  nextSlot += 1;
  return request(t.app)
    .post(api('/me/entries'))
    .set(who.headers)
    .send({
      date: today,
      // An Admin logs a different kind of entry from everyone else (DEC-031).
      entryType: who.user.role === 'admin' ? 'other' : 'meeting',
      description,
      startTime: `${hour}:00`,
      endTime: `${hour}:45`,
    });
};

const register = (who: SignedInEmployee, body: object = { endpoint: PHONE, keys: KEYS }) =>
  request(t.app).put(api('/notifications/push/subscription')).set(who.headers).send(body);

const unregister = (who: SignedInEmployee, endpoint = PHONE) =>
  request(t.app)
    .delete(api('/notifications/push/subscription'))
    .set(who.headers)
    .send({ endpoint });

describe('the key a phone subscribes with (DEC-081)', () => {
  it('goes to the Admin', async () => {
    const response = await request(t.app)
      .get(api('/notifications/push/key'))
      .set(admin.headers)
      .expect(200);

    expect((response.body as { data: PushKeyDto }).data.publicKey).toBe(push.publicKey);
  });

  it.each([
    ['a Team Lead', () => lead],
    ['an employee', () => ali],
  ])('is refused to %s', async (_who, caller) => {
    await request(t.app).get(api('/notifications/push/key')).set(caller().headers).expect(403);
  });

  it('is not there when the server has no push keys', async () => {
    const bare = buildTestApp({}, awaitBackground, null);
    const session = await signInAs(bare, 'admin', { team: null });

    await request(bare.app).get(api('/notifications/push/key')).set(session.headers).expect(404);
  });
});

describe('registering a phone', () => {
  it('saves it for the Admin, and again without making a second one', async () => {
    await register(admin).expect(204);
    await register(admin, {
      endpoint: PHONE,
      keys: KEYS,
      seenUpTo: new Date().toISOString(),
    }).expect(204);

    const saved = await PushSubscriptionModel.find().lean();
    expect(saved).toHaveLength(1);
    expect(String(saved[0]?.employeeId)).toBe(String(admin.employee._id));
  });

  it.each([
    ['a Team Lead', () => lead],
    ['an employee', () => ali],
  ])('is refused to %s, so their phone can never be alerted', async (_who, caller) => {
    await register(caller()).expect(403);

    expect(await PushSubscriptionModel.countDocuments()).toBe(0);
  });

  it('is refused for an address that is not a push service', async () => {
    await register(admin, { endpoint: 'https://example.com/hook', keys: KEYS }).expect(400);
    await register(admin, { endpoint: 'http://fcm.googleapis.com/x', keys: KEYS }).expect(400);
  });

  it('needs sign-in', async () => {
    await request(t.app)
      .put(api('/notifications/push/subscription'))
      .send({ endpoint: PHONE, keys: KEYS })
      .expect(401);
  });

  it('passes to whoever registers the same phone next, starting afresh', async () => {
    const second = await signInAs(t, 'admin', { team: null });
    await register(admin, { endpoint: PHONE, keys: KEYS, seenUpTo: new Date().toISOString() });

    await register(second).expect(204);

    const saved = await PushSubscriptionModel.find().lean();
    expect(saved).toHaveLength(1);
    expect(String(saved[0]?.employeeId)).toBe(String(second.employee._id));
    expect(saved[0]?.seenUpTo ?? null).toBeNull();
  });
});

describe('removing a phone', () => {
  it('can be done by whoever is signed in on it, whatever their role', async () => {
    await register(admin);

    await unregister(ali).expect(204);

    expect(await PushSubscriptionModel.countDocuments()).toBe(0);
  });

  it('is quiet about a phone that was not there', async () => {
    await unregister(admin, OTHER_PHONE).expect(204);
  });

  it('needs sign-in', async () => {
    await request(t.app)
      .delete(api('/notifications/push/subscription'))
      .send({ endpoint: PHONE })
      .expect(401);
  });
});

describe('alerting the Admin when logs are waiting', () => {
  it('sends one short message to the Admin phone when an employee logs work', async () => {
    await register(admin);

    await log(ali, 'Fixed the secret client invoice').expect(201);

    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]?.target.endpoint).toBe(PHONE);
    expect(push.sent[0]?.message).toMatchObject({
      title: '1 new log to review',
      body: "You haven't seen this yet. Tap to open.",
      tag: 'unseen-logs',
      url: '/',
    });
  });

  it('says nothing about who logged or what, so a lock screen shows nothing private', async () => {
    await register(admin);

    await log(ali, 'Fixed the secret client invoice');

    const everything = JSON.stringify(push.sent);
    expect(everything).not.toContain('secret');
    expect(everything).not.toContain(ali.employee.name);
  });

  it('does not alert for the Admin’s own logs', async () => {
    await register(admin);

    await log(admin).expect(201);

    expect(push.sent).toEqual([]);
  });

  it('alerts for a Team Lead’s logs too', async () => {
    await register(admin);

    await log(lead);

    expect(push.sent).toHaveLength(1);
  });

  it('holds back a second alert for 15 minutes, then counts everything unseen', async () => {
    await register(admin);
    await log(ali);

    await log(sana);
    expect(push.sent).toHaveLength(1);

    t.clock.advance(16 * MINUTE_MS);
    await log(ali).expect(201);

    expect(push.sent).toHaveLength(2);
    expect(push.sent[1]?.message.title).toBe('3 new logs to review');
    expect(push.sent[1]?.message.body).toBe("You haven't seen these yet. Tap to open.");
  });

  it('counts only what the phone has not seen', async () => {
    await register(admin, {
      endpoint: PHONE,
      keys: KEYS,
      seenUpTo: new Date(Date.now() + 5 * MINUTE_MS).toISOString(),
    });

    await log(ali);

    expect(push.sent).toEqual([]);
  });

  it('reaches every phone the Admin has registered', async () => {
    await register(admin);
    await register(admin, { endpoint: OTHER_PHONE, keys: KEYS });

    await log(ali);

    expect(push.sent.map((sent) => sent.target.endpoint).sort()).toEqual([PHONE, OTHER_PHONE]);
  });

  it('never reaches a phone that belongs to someone who is not an Admin', async () => {
    await PushSubscriptionModel.create({
      employeeId: lead.employee._id,
      endpoint: OTHER_PHONE,
      p256dh: KEYS.p256dh,
      auth: KEYS.auth,
    });
    await register(admin);

    await log(ali);

    expect(push.sent.map((sent) => sent.target.endpoint)).toEqual([PHONE]);
  });

  it('stops reaching an Admin who has been made an employee', async () => {
    await register(admin);
    await EmployeeModel.updateOne({ _id: admin.employee._id }, { role: 'employee' });

    await log(ali);

    expect(push.sent).toEqual([]);
  });

  it('sends only one alert when two logs arrive together', async () => {
    await register(admin);

    await Promise.all([log(ali), log(sana)]);

    expect(push.sent).toHaveLength(1);
  });

  it('forgets a phone the push service says is gone', async () => {
    await register(admin);
    push.outcome = 'gone';

    await log(ali).expect(201);

    expect(await PushSubscriptionModel.countDocuments()).toBe(0);
  });

  it('still saves the log when sending fails, and tries again at the next log', async () => {
    await register(admin);
    push.outcome = new Error('push service unreachable');

    await log(ali).expect(201);
    push.outcome = 'sent';
    await log(sana).expect(201);

    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]?.message.title).toBe('2 new logs to review');
  });

  it('does nothing, and breaks nothing, when the server has no push keys', async () => {
    const bare = buildTestApp({}, awaitBackground, null);
    const bareAdmin = await signInAs(bare, 'admin', { team: null });
    const bareEmployee = await signInAs(bare, 'employee', {
      team: await createTeam({ name: 'X' }),
    });
    await PushSubscriptionModel.create({
      employeeId: bareAdmin.employee._id,
      endpoint: PHONE,
      p256dh: KEYS.p256dh,
      auth: KEYS.auth,
    });

    const response = await request(bare.app)
      .post(api('/me/entries'))
      .set(bareEmployee.headers)
      .send({
        date: todayIn('Asia/Karachi', bare.clock.now()),
        entryType: 'meeting',
        description: 'Stand-up',
        startTime: '09:00',
        endTime: '09:15',
      });

    expect(response.status).toBe(201);
  });
});
