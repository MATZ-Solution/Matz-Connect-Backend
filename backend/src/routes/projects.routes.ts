import {
  PERMISSIONS,
  createProjectSchema,
  idParamsSchema,
  projectListQuerySchema,
  updateProjectSchema,
} from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { ProjectsController } from '../controllers/projects.controller.js';

export function projectRoutes(controller: ProjectsController): RouteDefinition[] {
  const access = PERMISSIONS.PROJECTS_MANAGE;
  return [
    defineRoute({
      method: 'get',
      path: '/projects',
      access,
      schemas: { query: projectListQuerySchema },
      handle: ({ query, res }) => controller.list(query, res),
    }),
    defineRoute({
      method: 'post',
      path: '/projects',
      access,
      schemas: { body: createProjectSchema },
      handle: ({ body, res }) => controller.create(body, res),
    }),
    defineRoute({
      method: 'patch',
      path: '/projects/:id',
      access,
      schemas: { params: idParamsSchema, body: updateProjectSchema },
      handle: ({ params, body, res }) => controller.update(params.id, body, res),
    }),
  ];
}
