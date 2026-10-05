import type { DashboardDto, ListResponse, LogEntryDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { PasswordHasher } from '../../src/core/security/password-hasher.js';
import { DEMO_SIGN_INS } from '../../src/scripts/demo/demo-company.js';
import { seedDemoCompany } from '../../src/scripts/demo/seed-demo-company.js';
import { api, bearer, signIn } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

const NOW = new Date('2026-09-24T06:00:00Z');
const TODAY = '2026-09-24';
const PASSWORD = 'demo-password-for-tests';

useTestDatabase();

let t: TestApp;

beforeEach(async () => {
  t = buildTestApp();
  t.clock.set(NOW);
  await seedDemoCompany({
    passwordHash: await new PasswordHasher(4).hash(PASSWORD),
    timeZone: 'Asia/Karachi',
    now: NOW,
  });
});

async function get<T>(email: string, path: string, query: Record<string, string> = {}) {
  const session = await signIn(t, email, PASSWORD);
  const response = await request(t.app)
    .get(api(path))
    .query(query)
    .set(bearer(session.accessToken));
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return response.body as T;
}

describe('demo data (seed-demo)', () => {
  it("lets the Employee sign in and see today's entries, which they can still edit", async () => {
    const today = await get<ListResponse<LogEntryDto>>(DEMO_SIGN_INS.employee, '/me/entries', {
      from: TODAY,
      to: TODAY,
    });
    const earlier = await get<ListResponse<LogEntryDto>>(DEMO_SIGN_INS.employee, '/me/entries', {
      to: '2026-09-23',
    });

    expect(today.data.length).toBeGreaterThan(0);
    expect(today.data.every((entry) => entry.editable)).toBe(true);
    expect(earlier.data.length).toBeGreaterThan(0);
    expect(earlier.data.every((entry) => !entry.editable)).toBe(true);
  });

  it("gives the Team Lead a dashboard with their team's hours and learning", async () => {
    const { data } = await get<{ data: DashboardDto }>(
      DEMO_SIGN_INS.teamLead,
      '/reports/team-dashboard',
    );

    expect(data.team?.name).toBe('MERN Stack');
    expect(data.tiles.hoursThisMonth).toBeGreaterThan(0);
    expect(data.projectHours.length).toBeGreaterThan(0);
    expect(data.skills.some((row) => row.completions > 0)).toBe(true);
  });

  it('gives the Admin a company dashboard covering every team', async () => {
    const { data } = await get<{ data: DashboardDto }>(
      DEMO_SIGN_INS.admin,
      '/reports/company-dashboard',
    );

    expect(data.team).toBeNull();
    expect(data.employeeHours.length).toBeGreaterThanOrEqual(12);
  });
});
