import { PERMISSIONS, createEntryCategorySchema, idParamsSchema } from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { EntryCategoriesController } from '../controllers/entry-categories.controller.js';

/** DEC-040: the Admin adds and removes their own entry categories; the form reads them as options. */
export function entryCategoryRoutes(controller: EntryCategoriesController): RouteDefinition[] {
  const access = PERMISSIONS.ENTRY_CATEGORIES_MANAGE;
  return [
    defineRoute({
      method: 'post',
      path: '/entry-categories',
      access,
      schemas: { body: createEntryCategorySchema },
      handle: ({ body, res }) => controller.create(body, res),
    }),
    defineRoute({
      method: 'delete',
      path: '/entry-categories/:id',
      access,
      schemas: { params: idParamsSchema },
      handle: ({ params, res }) => controller.remove(params.id, res),
    }),
  ];
}
