import { API_BASE_PATH, permissionsFor, type EntityRef, type Role } from '@matz/shared';
import { vi } from 'vitest';

export const TEST_TIMEZONE = 'Asia/Karachi';

export function respond(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });
}

/** A page of results in the API's list envelope. */
export function page<T>(items: readonly T[]) {
  return {
    data: items,
    meta: { page: 1, pageSize: 25, totalItems: items.length, totalPages: items.length ? 1 : 0 },
  };
}

export interface StubRequest {
  method: string;
  /** Path below the API base, e.g. "/reports/team-dashboard". */
  path: string;
  query: URLSearchParams;
  body: unknown;
}

export type StubHandler = (request: StubRequest) => Response | undefined;

/**
 * Replaces fetch with a fake API: a signed-in user of the given role (or nobody, for `null`), the
 * app settings, then `handler` for everything else (404 when it returns nothing). Returns the
 * requests it saw.
 */
export function stubApi(
  user: { role: Role; name?: string; team?: EntityRef | null } | null,
  handler: StubHandler = () => undefined,
): StubRequest[] {
  const requests: StubRequest[] = [];
  const session = user && {
    data: {
      accessToken: 'token',
      expiresIn: 900,
      user: {
        id: '64b7f0c2a1b2c3d4e5f60718',
        name: user.name ?? 'Signed In',
        email: 'signed.in@matz.test',
        role: user.role,
        status: 'active',
        team: user.team ?? null,
        permissions: permissionsFor(user.role),
      },
    },
  };

  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(
        input instanceof Request ? input.url : input.toString(),
        'http://app.test',
      );
      const request: StubRequest = {
        method: init?.method ?? 'GET',
        path: url.pathname.slice(API_BASE_PATH.length),
        query: url.searchParams,
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      };
      if (request.path === '/auth/refresh') {
        return Promise.resolve(
          session
            ? respond(200, session)
            : respond(401, { status: 401, code: 'UNAUTHENTICATED', detail: 'Please sign in.' }),
        );
      }
      if (request.path === '/settings') {
        return Promise.resolve(respond(200, { data: { companyTimezone: TEST_TIMEZONE } }));
      }
      requests.push(request);
      return Promise.resolve(
        handler(request) ??
          respond(404, { status: 404, code: 'NOT_FOUND', detail: `No stub for ${request.path}` }),
      );
    }),
  );
  return requests;
}
