import { PERMISSIONS, idParamsSchema, reportQuerySchema } from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { ProfileController } from '../controllers/profile.controller.js';

/**
 * A person's work and learning overview (EMP18, TL06, ADM16). One route per kind of viewer, each
 * with its own access rule, like the entry histories: "/me" is always the caller, the team route
 * is limited to the viewer's team in the service, and only Admins reach any employee.
 */
export function profileRoutes(controller: ProfileController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/me/profile',
      access: PERMISSIONS.ENTRIES_VIEW_OWN,
      schemas: { query: reportQuerySchema },
      handle: ({ auth, query, res }) => controller.mine(auth, query, res),
    }),
    // DEC-086: the caller's own ID and personal details, read-only; only an Admin changes them.
    defineRoute({
      method: 'get',
      path: '/me/details',
      access: 'authenticated',
      handle: ({ auth, res }) => controller.myDetails(auth, res),
    }),
    defineRoute({
      method: 'get',
      path: '/team/members/:id/profile',
      access: PERMISSIONS.TEAM_ENTRIES_VIEW,
      schemas: { params: idParamsSchema, query: reportQuerySchema },
      handle: ({ auth, params, query, res }) =>
        controller.ofTeamMember(auth, params.id, query, res),
    }),
    defineRoute({
      method: 'get',
      path: '/employees/:id/profile',
      access: PERMISSIONS.EMPLOYEES_MANAGE,
      schemas: { params: idParamsSchema, query: reportQuerySchema },
      handle: ({ params, query, res }) => controller.ofEmployee(params.id, query, res),
    }),
  ];
}
