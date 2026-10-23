import {
  PERMISSIONS,
  employeeEntryParamsSchema,
  entryListQuerySchema,
  entrySchema,
  idParamsSchema,
  teamEntryListQuerySchema,
} from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { EntriesController } from '../controllers/entries.controller.js';

/** The caller's own daily log. "/me" makes the data scope explicit: only the caller's entries. */
export function entryRoutes(controller: EntriesController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/me/entries',
      access: PERMISSIONS.ENTRIES_VIEW_OWN,
      schemas: { query: entryListQuerySchema },
      handle: ({ auth, query, res }) => controller.list(auth, query, res),
    }),
    defineRoute({
      method: 'get',
      path: '/me/entries/filters',
      access: PERMISSIONS.ENTRIES_VIEW_OWN,
      handle: ({ auth, res }) => controller.filters(auth, res),
    }),
    defineRoute({
      method: 'post',
      path: '/me/entries',
      access: PERMISSIONS.ENTRIES_LOG_OWN,
      schemas: { body: entrySchema },
      handle: ({ auth, body, res }) => controller.create(auth, body, res),
    }),
    defineRoute({
      method: 'put',
      path: '/me/entries/:id',
      access: PERMISSIONS.ENTRIES_EDIT_OWN,
      schemas: { params: idParamsSchema, body: entrySchema },
      handle: ({ auth, params, body, res }) => controller.replace(auth, params.id, body, res),
    }),
    defineRoute({
      method: 'delete',
      path: '/me/entries/:id',
      access: PERMISSIONS.ENTRIES_EDIT_OWN,
      schemas: { params: idParamsSchema },
      handle: ({ auth, params, res }) => controller.remove(auth, params.id, res),
    }),
    defineRoute({
      method: 'get',
      path: '/me/entry-options',
      access: PERMISSIONS.ENTRIES_LOG_OWN,
      handle: ({ auth, res }) => controller.options(auth, res),
    }),

    // TL04: a team member's history, read-only; scoped to the viewer's team in the service.
    defineRoute({
      method: 'get',
      path: '/team/members/:id/entries',
      access: PERMISSIONS.TEAM_ENTRIES_VIEW,
      schemas: { params: idParamsSchema, query: teamEntryListQuerySchema },
      handle: ({ auth, params, query, res }) =>
        controller.listForTeamMember(auth, params.id, query, res),
    }),

    // ADM04, ADM12: any employee's history, and Admin corrections to it (audited, D11).
    defineRoute({
      method: 'get',
      path: '/employees/:id/entries',
      access: PERMISSIONS.EMPLOYEES_MANAGE,
      schemas: { params: idParamsSchema, query: entryListQuerySchema },
      handle: ({ params, query, res }) => controller.listForEmployee(params.id, query, res),
    }),
    defineRoute({
      method: 'put',
      path: '/employees/:id/entries/:entryId',
      access: PERMISSIONS.ENTRIES_CORRECT_ANY,
      schemas: { params: employeeEntryParamsSchema, body: entrySchema },
      handle: ({ auth, params, body, res }) =>
        controller.correct(auth, params.id, params.entryId, body, res),
    }),
    defineRoute({
      method: 'delete',
      path: '/employees/:id/entries/:entryId',
      access: PERMISSIONS.ENTRIES_CORRECT_ANY,
      schemas: { params: employeeEntryParamsSchema },
      handle: ({ auth, params, res }) =>
        controller.removeAsAdmin(auth, params.id, params.entryId, res),
    }),
  ];
}
