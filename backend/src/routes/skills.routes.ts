import {
  PERMISSIONS,
  createOwnSkillSchema,
  createSkillSchema,
  idParamsSchema,
  skillListQuerySchema,
  updateSkillSchema,
} from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { SkillsController } from '../controllers/skills.controller.js';

export function skillRoutes(controller: SkillsController): RouteDefinition[] {
  const access = PERMISSIONS.SKILLS_MANAGE;
  return [
    defineRoute({
      method: 'get',
      path: '/skills',
      access,
      schemas: { query: skillListQuerySchema },
      handle: ({ query, res }) => controller.list(query, res),
    }),
    defineRoute({
      method: 'post',
      path: '/skills',
      access,
      schemas: { body: createSkillSchema },
      handle: ({ body, res }) => controller.createCompany(body, res),
    }),
    // DEC-032: an employee's own skills are added by them, as part of logging their time.
    defineRoute({
      method: 'post',
      path: '/me/skills',
      access: PERMISSIONS.ENTRIES_LOG_OWN,
      schemas: { body: createOwnSkillSchema },
      handle: ({ auth, body, res }) => controller.createOwn(auth, body, res),
    }),
    defineRoute({
      method: 'patch',
      path: '/skills/:id',
      access,
      schemas: { params: idParamsSchema, body: updateSkillSchema },
      handle: ({ params, body, res }) => controller.update(params.id, body, res),
    }),
  ];
}
