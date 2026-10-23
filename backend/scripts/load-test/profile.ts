import type { Role } from '@matz/shared';

/**
 * The synthetic organisation behind the load test (NFR01, NFR03): 100 users and five years of
 * entries (about 625,000), shared by the seed and the load run so both agree on who exists.
 */
export const LOAD_PROFILE = {
  users: 100,
  teams: 5,
  /** Team Leads are spread across the teams; user 0 is the Admin. */
  teamLeads: 5,
  projectsPerTeam: 5,
  skills: 30,
  years: 5,
} as const;

/** Load-test accounts live on this domain, so they can never be mistaken for real people. */
const EMAIL_DOMAIN = 'load-test.matz.invalid';

export interface LoadUser {
  index: number;
  email: string;
  name: string;
  role: Role;
  /** Index of the user's team; null for the Admin (D20). */
  team: number | null;
}

export function loadUser(index: number): LoadUser {
  const number = String(index).padStart(3, '0');
  const role: Role =
    index === 0 ? 'admin' : index <= LOAD_PROFILE.teamLeads ? 'team_lead' : 'employee';
  return {
    index,
    email: `user${number}@${EMAIL_DOMAIN}`,
    name: `Load User ${number}`,
    role,
    team: role === 'admin' ? null : (index - 1) % LOAD_PROFILE.teams,
  };
}

export function loadUsers(): LoadUser[] {
  return Array.from({ length: LOAD_PROFILE.users }, (_, index) => loadUser(index));
}

/** The password every load-test account shares. It is read from the environment, never code. */
export function loadTestPassword(): string {
  const password = process.env.LOAD_TEST_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error('Set LOAD_TEST_PASSWORD to a password of at least 12 characters.');
  }
  return password;
}

/** A small deterministic random generator (mulberry32), so every seed produces the same data. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}
