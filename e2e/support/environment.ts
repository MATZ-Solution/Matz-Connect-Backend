/** Where the end-to-end server listens; its own port, so it never clashes with `npm run dev`. */
export const E2E_PORT = Number(process.env.E2E_PORT ?? 4180);
export const E2E_BASE_URL = `http://127.0.0.1:${E2E_PORT}`;

/** Only a database with this suffix is ever cleared, so real data can never be touched. */
export const E2E_DATABASE_SUFFIX = 'e2e';

export type E2eRole = 'admin' | 'lead' | 'employee';

export interface E2eUser {
  name: string;
  email: string;
  password: string;
}

export type E2eUsers = Record<E2eRole, E2eUser>;

/** Global setup creates the accounts and hands them to the tests through this variable. */
const USERS_VARIABLE = 'E2E_USERS';

export function publishUsers(users: E2eUsers): void {
  process.env[USERS_VARIABLE] = JSON.stringify(users);
}

export function e2eUsers(): E2eUsers {
  const json = process.env[USERS_VARIABLE];
  if (!json) throw new Error('E2E_USERS is not set. Run the tests through Playwright.');
  return JSON.parse(json) as E2eUsers;
}

/** Seeded names the tests look for. */
export const SEEDED = {
  team: 'E2E Team',
  project: 'E2E Website',
  secondProject: 'E2E Mobile App',
  skill: 'E2E React',
} as const;
