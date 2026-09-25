import { API_BASE_PATH, type AuthSessionDto, type Role } from '@matz/shared';
import request, { type Response } from 'supertest';
import { expect } from 'vitest';
import { REFRESH_COOKIE_NAME } from '../../src/modules/auth/refresh-cookie.js';
import type { EmployeeDocument } from '../../src/modules/employees/employee.model.js';
import type { TeamDocument } from '../../src/modules/teams/team.model.js';
import { DEFAULT_PASSWORD, createEmployee } from './factories.js';
import type { TestApp } from './test-app.js';

export const api = (path: string): string => `${API_BASE_PATH}${path}`;

export function bearer(accessToken: string): { Authorization: string } {
  return { Authorization: `Bearer ${accessToken}` };
}

/** The "name=value" pair of the refresh cookie set by a response, if any. */
export function refreshCookieFrom(response: Response): string | undefined {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((value) => value.startsWith(`${REFRESH_COOKIE_NAME}=`));
  const pair = cookie?.split(';')[0];
  return pair && pair !== `${REFRESH_COOKIE_NAME}=` ? pair : undefined;
}

export interface SignedIn {
  accessToken: string;
  refreshCookie: string;
  user: AuthSessionDto['user'];
}

export async function signIn(
  t: TestApp,
  email: string,
  password: string = DEFAULT_PASSWORD,
): Promise<SignedIn> {
  const response = await request(t.app).post(api('/auth/login')).send({ email, password });
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  const body = (response.body as { data: AuthSessionDto }).data;
  const refreshCookie = refreshCookieFrom(response);
  expect(refreshCookie).toBeDefined();
  return { accessToken: body.accessToken, refreshCookie: refreshCookie!, user: body.user };
}

export interface SignedInEmployee extends SignedIn {
  employee: EmployeeDocument;
  headers: { Authorization: string };
}

export async function signInAs(
  t: TestApp,
  role: Role,
  options: { team?: TeamDocument | null } = {},
): Promise<SignedInEmployee> {
  const employee = await createEmployee({ role, ...options });
  const session = await signIn(t, employee.email);
  return { ...session, employee, headers: bearer(session.accessToken) };
}

/** Pulls the token out of an invitation or reset email (the link carries it after "#token="). */
export function tokenFromEmail(text: string | undefined): string {
  const match = /#token=([A-Za-z0-9_-]+)/.exec(text ?? '');
  expect(match, 'email should contain a #token= link').not.toBeNull();
  return match![1]!;
}
