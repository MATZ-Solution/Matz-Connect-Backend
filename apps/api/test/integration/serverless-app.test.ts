import { createServer } from 'node:http';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createServerlessHandler, leaveBodyToExpress } from '../../src/core/http/serverless.js';
import { DEFAULT_PASSWORD, createEmployee } from '../support/factories.js';
import { api } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
beforeEach(() => {
  t = buildTestApp();
});

describe('the app behind the serverless handler (DEC-026)', () => {
  it('signs in through the handler, as a Vercel Function would serve it', async () => {
    const employee = await createEmployee();
    const handler = leaveBodyToExpress(
      createServerlessHandler(
        () => Promise.resolve(t.app),
        () => undefined,
      ),
    );

    const response = await request(createServer(handler))
      .post(api('/auth/login'))
      .send({ email: employee.email, password: DEFAULT_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe(employee.email);
  });
});
