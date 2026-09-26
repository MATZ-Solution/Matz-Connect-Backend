import { API_BASE_PATH, ROLES, hasPermission, type Role } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RouteDefinition } from '../../src/core/http/route.js';
import { signInAs } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

/**
 * VA03 / NFR07 / ADM14: every API route is called by a signed-out user and by each role.
 * Routes are read from the same registry the app mounts, so a new route is covered automatically.
 */

const PUBLIC_ROUTES = [
  'GET /health',
  'POST /auth/login',
  'POST /auth/refresh',
  'POST /auth/logout',
  'POST /auth/password/forgot',
  'POST /auth/password/set',
];

const SOME_ID = '64b7f0c2a1b2c3d4e5f60718';

useTestDatabase();

let t: TestApp;
beforeEach(() => {
  t = buildTestApp();
});

const label = (route: RouteDefinition) => `${route.method.toUpperCase()} ${route.path}`;

type ProtectedRoute = RouteDefinition & { access: Exclude<RouteDefinition['access'], 'public'> };
const isProtected = (route: RouteDefinition): route is ProtectedRoute => route.access !== 'public';

function call(route: RouteDefinition, headers: Record<string, string> = {}) {
  const url = API_BASE_PATH + route.path.replace(/:\w+/g, SOME_ID);
  return request(t.app)[route.method](url).set(headers).send({});
}

describe('route access policy', () => {
  it('makes only the sign-in and health routes public', () => {
    const publicRoutes = t.container.routes.filter((route) => route.access === 'public');
    expect(publicRoutes.map(label).sort()).toEqual([...PUBLIC_ROUTES].sort());
  });

  it('offers no way to change or delete audit records (ADM13, NFR11)', async () => {
    const auditRoutes = t.container.routes.filter((route) => route.path.startsWith('/audit-log'));
    expect(auditRoutes.map(label)).toEqual(['GET /audit-log']);

    const { headers } = await signInAs(t, 'admin');
    for (const method of ['put', 'patch', 'delete'] as const) {
      const response = await request(t.app)
        [method](`${API_BASE_PATH}/audit-log/${SOME_ID}`)
        .set(headers);
      expect(response.status, method).toBe(404);
    }
  });

  it('refuses a signed-out caller on every non-public route', async () => {
    for (const route of t.container.routes.filter(isProtected)) {
      const response = await call(route);
      expect(response.status, label(route)).toBe(401);
    }
  });

  it.each(ROLES)(
    'lets the %s role reach exactly the routes its permissions allow',
    async (role: Role) => {
      const { headers } = await signInAs(t, role);

      for (const route of t.container.routes.filter(isProtected)) {
        const allowed = route.access === 'authenticated' || hasPermission(role, route.access);
        const response = await call(route, headers);

        if (allowed) {
          expect([401, 403], `${role} should reach ${label(route)}`).not.toContain(response.status);
        } else {
          expect(response.status, `${role} must be refused ${label(route)}`).toBe(403);
          expect(response.body).toMatchObject({
            code: 'FORBIDDEN',
            detail: "You don't have access to this.",
          });
        }
      }
    },
  );
});
