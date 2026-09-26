/**
 * Load test for NFR01 and NFR03: 100 simulated users against a running API whose database was
 * seeded with `npm run load:seed`. Each user signs in, then repeats what their role does in the
 * app, with think time between steps. It fails unless 95% of requests finish within 500 ms and 99%
 * within 1 s, with at most 1% errors.
 *
 *   LOAD_TEST_PASSWORD=<as seeded>  npm run load:run -w @matz/api
 *
 * Settings (environment): LOAD_TEST_BASE_URL (default http://127.0.0.1:4000),
 * LOAD_TEST_DURATION_SECONDS (120), LOAD_TEST_RAMP_UP_SECONDS (20),
 * LOAD_TEST_THINK_TIME_MS (the most a user waits between steps, 1000), LOAD_TEST_USERS (100).
 */
import {
  API_BASE_PATH,
  ERROR_CODES,
  EXPORT_FORMATS,
  todayIn,
  type AppSettingsDto,
  type AuthSessionDto,
  type ItemResponse,
  type ListResponse,
  type LogEntryDto,
  type TeamMemberDto,
} from '@matz/shared';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  LOAD_PROFILE,
  loadTestPassword,
  loadUser,
  loadUsers,
  seededRandom,
  type LoadUser,
} from './profile.js';

/** NFR01. */
const TARGETS = { p95Ms: 500, p99Ms: 1000, maxErrorRate: 0.01 } as const;

const settings = {
  baseUrl: process.env.LOAD_TEST_BASE_URL ?? 'http://127.0.0.1:4000',
  durationMs: Number(process.env.LOAD_TEST_DURATION_SECONDS ?? 120) * 1000,
  rampUpMs: Number(process.env.LOAD_TEST_RAMP_UP_SECONDS ?? 20) * 1000,
  thinkTimeMs: Number(process.env.LOAD_TEST_THINK_TIME_MS ?? 1000),
  users: Math.min(Number(process.env.LOAD_TEST_USERS ?? LOAD_PROFILE.users), LOAD_PROFILE.users),
};

class RequestFailed extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
  ) {
    super(`HTTP ${status}${code ? ` ${code}` : ''}`);
  }
}

/** Latencies and failures per step, e.g. "GET /reports/team-dashboard". */
const results = new Map<string, { latencies: number[]; failures: number }>();

function record(step: string, latencyMs: number, failed: boolean): void {
  const entry = results.get(step) ?? { latencies: [], failures: 0 };
  entry.latencies.push(latencyMs);
  if (failed) entry.failures += 1;
  results.set(step, entry);
}

interface Session {
  user: LoadUser;
  token: string;
  today: string;
  /** Next free five-minute slot today, so the entries this user logs never overlap. */
  nextSlot: number;
  random: () => number;
}

async function call<T>(
  step: string,
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<T> {
  const started = performance.now();
  let status = 0;
  try {
    const response = await fetch(`${settings.baseUrl}${API_BASE_PATH}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(options.token && { Authorization: `Bearer ${options.token}` }),
        ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    status = response.status;
    const isJson = response.headers.get('content-type')?.includes('json') ?? false;
    const body: unknown = isJson ? await response.json() : await response.arrayBuffer();
    if (!response.ok) {
      const code = isJson ? (body as { code?: string }).code : undefined;
      throw new RequestFailed(status, code);
    }
    return body as T;
  } finally {
    record(step, performance.now() - started, status === 0 || status >= 400);
  }
}

async function signIn(user: LoadUser, password: string): Promise<string> {
  const session = await call<ItemResponse<AuthSessionDto>>(
    'POST /auth/login',
    'POST',
    '/auth/login',
    {
      body: { email: user.email, password },
    },
  );
  return session.data.accessToken;
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

type Step = (session: Session) => Promise<unknown>;

const EMPLOYEE_STEPS: readonly [Step, number][] = [
  // Home / Today (EMP05).
  [
    (s) =>
      call(
        'GET /me/entries (today)',
        'GET',
        `/me/entries?from=${s.today}&to=${s.today}&sort=date&pageSize=100`,
        {
          token: s.token,
        },
      ),
    3,
  ],
  // New Log Entry: the live dropdowns, then saving (EMP06–EMP10).
  [(s) => call('GET /me/entry-options', 'GET', '/me/entry-options', { token: s.token }), 2],
  [
    (s) => {
      const start = s.nextSlot * 5;
      s.nextSlot += 1;
      return call('POST /me/entries', 'POST', '/me/entries', {
        token: s.token,
        body: {
          date: s.today,
          entryType: 'meeting',
          projectId: null,
          skillId: null,
          description: 'Load test entry',
          startTime: clock(start),
          endTime: clock(start + 5),
          status: 'completed',
          notes: '',
        },
      });
    },
    1,
  ],
  // My History (EMP13, EMP14).
  [
    (s) =>
      call('GET /me/entries (history)', 'GET', '/me/entries?page=1&pageSize=25&sort=-date', {
        token: s.token,
      }),
    2,
  ],
  [(s) => call('GET /me/entries/filters', 'GET', '/me/entries/filters', { token: s.token }), 1],
];

const TEAM_LEAD_STEPS: readonly [Step, number][] = [
  ...EMPLOYEE_STEPS,
  [
    (s) =>
      call('GET /reports/team-dashboard', 'GET', '/reports/team-dashboard', { token: s.token }),
    3,
  ],
  [
    async (s) => {
      const members = await call<ItemResponse<TeamMemberDto[]>>(
        'GET /team/members',
        'GET',
        '/team/members',
        {
          token: s.token,
        },
      );
      const member = members.data[Math.floor(s.random() * members.data.length)];
      if (member) {
        await call('GET /team/members/:id/entries', 'GET', `/team/members/${member.id}/entries`, {
          token: s.token,
        });
      }
    },
    1,
  ],
];

const ADMIN_STEPS: readonly [Step, number][] = [
  ...EMPLOYEE_STEPS,
  [
    (s) =>
      call('GET /reports/company-dashboard', 'GET', '/reports/company-dashboard', {
        token: s.token,
      }),
    3,
  ],
  [
    (s) =>
      call('GET /employees', 'GET', '/employees?page=1&pageSize=25&sort=name', { token: s.token }),
    1,
  ],
  [
    (s) =>
      call('GET /audit-log', 'GET', '/audit-log?page=1&pageSize=25&sort=-createdAt', {
        token: s.token,
      }),
    1,
  ],
  [
    (s) => {
      const format = EXPORT_FORMATS[Math.floor(s.random() * EXPORT_FORMATS.length)] ?? 'csv';
      return call(
        'GET /reports/entries/export',
        'GET',
        `/reports/entries/export?format=${format}`,
        {
          token: s.token,
        },
      );
    },
    1,
  ],
];

const STEPS_BY_ROLE = { employee: EMPLOYEE_STEPS, team_lead: TEAM_LEAD_STEPS, admin: ADMIN_STEPS };

function chooseStep(steps: readonly [Step, number][], random: () => number): Step {
  const total = steps.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [step, weight] of steps) {
    roll -= weight;
    if (roll <= 0) return step;
  }
  const last = steps.at(-1);
  if (!last) throw new Error('A role needs at least one step');
  return last[0];
}

async function virtualUser(
  user: LoadUser,
  password: string,
  today: string,
  endAt: number,
): Promise<void> {
  const random = seededRandom(1000 + user.index);
  let token = await signIn(user, password);
  // Start logging after anything already logged today, e.g. by an earlier run.
  const existing = await call<ListResponse<LogEntryDto>>(
    'GET /me/entries (today)',
    'GET',
    `/me/entries?from=${today}&to=${today}&pageSize=100`,
    { token },
  );
  const lastEnd = existing.data.reduce(
    (latest, entry) =>
      Math.max(latest, Number(entry.endTime.slice(0, 2)) * 60 + Number(entry.endTime.slice(3))),
    0,
  );
  const session: Session = { user, token, today, nextSlot: Math.ceil(lastEnd / 5), random };

  while (performance.now() < endAt) {
    await sleep(random() * settings.thinkTimeMs);
    try {
      await chooseStep(STEPS_BY_ROLE[user.role], random)(session);
    } catch (error) {
      if (error instanceof RequestFailed && error.code === ERROR_CODES.TOKEN_EXPIRED) {
        token = await signIn(user, password);
        session.token = token;
      }
      // Other failures are already counted; keep going like a real user would.
    }
  }
}

function percentile(sorted: readonly number[], share: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1)] ?? 0;
}

function summarise(elapsedMs: number): boolean {
  const rows = [...results.entries()].map(([step, { latencies, failures }]) => {
    const sorted = [...latencies].sort((a, b) => a - b);
    return {
      step,
      requests: sorted.length,
      failures,
      'p50 ms': Math.round(percentile(sorted, 0.5)),
      'p95 ms': Math.round(percentile(sorted, 0.95)),
      'p99 ms': Math.round(percentile(sorted, 0.99)),
      'max ms': Math.round(sorted.at(-1) ?? 0),
    };
  });
  rows.sort((a, b) => b['p95 ms'] - a['p95 ms']);
  console.table(rows);

  const all = [...results.values()].flatMap((entry) => entry.latencies).sort((a, b) => a - b);
  const failures = [...results.values()].reduce((sum, entry) => sum + entry.failures, 0);
  const p95 = percentile(all, 0.95);
  const p99 = percentile(all, 0.99);
  const errorRate = all.length === 0 ? 1 : failures / all.length;
  const passed = p95 <= TARGETS.p95Ms && p99 <= TARGETS.p99Ms && errorRate <= TARGETS.maxErrorRate;

  console.log(
    [
      `${settings.users} users, ${all.length} requests in ${Math.round(elapsedMs / 1000)} s ` +
        `(${Math.round(all.length / (elapsedMs / 1000))} per second)`,
      `p95 ${Math.round(p95)} ms (target ${TARGETS.p95Ms}) · p99 ${Math.round(p99)} ms (target ${TARGETS.p99Ms}) · ` +
        `errors ${(errorRate * 100).toFixed(2)}% (target ${TARGETS.maxErrorRate * 100}%)`,
      passed ? 'NFR01: PASS' : 'NFR01: FAIL',
    ].join('\n'),
  );
  return passed;
}

/**
 * Today's date in the company timezone. The settings need a signed-in user, so the first load-test
 * account reads them once before the run; these requests are not part of the measurements.
 */
async function companyToday(password: string): Promise<string> {
  const api = `${settings.baseUrl}${API_BASE_PATH}`;
  const health = await fetch(`${api}/health`).catch(() => null);
  if (!health?.ok) throw new Error(`The API at ${settings.baseUrl} is not answering.`);

  const { email } = loadUser(0);
  const login = await fetch(`${api}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!login.ok) {
    throw new Error(
      `Signing in as ${email} failed (HTTP ${login.status}). Was this database seeded with the ` +
        'same LOAD_TEST_PASSWORD?',
    );
  }
  const { data: session } = (await login.json()) as ItemResponse<AuthSessionDto>;
  const response = await fetch(`${api}/settings`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  if (!response.ok) throw new Error(`Reading the settings failed (HTTP ${response.status}).`);
  const { data } = (await response.json()) as ItemResponse<AppSettingsDto>;
  return todayIn(data.companyTimezone);
}

async function main(): Promise<void> {
  const password = loadTestPassword();
  const today = await companyToday(password);

  const users = loadUsers().slice(0, settings.users);
  const started = performance.now();
  const endAt = started + settings.rampUpMs + settings.durationMs;
  console.log(
    `Running ${users.length} users against ${settings.baseUrl}: ${settings.rampUpMs / 1000} s ramp-up, ` +
      `then ${settings.durationMs / 1000} s…`,
  );
  await Promise.all(
    users.map(async (user, index) => {
      // Sign-ins are spread over the ramp-up, as they are on a real morning.
      await sleep((settings.rampUpMs * index) / users.length);
      await virtualUser(user, password, today, endAt).catch((error: unknown) => {
        console.error(
          `${user.email} stopped: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
    }),
  );
  if (!summarise(performance.now() - started)) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
