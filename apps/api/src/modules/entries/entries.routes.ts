import { PERMISSIONS, entryListQuerySchema, entrySchema, idParamsSchema } from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../../core/http/route.js';
import type { EntriesController } from './entries.controller.js';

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
  ];
}
