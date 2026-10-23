import {
  PERMISSIONS,
  createTeamSchema,
  idParamsSchema,
  teamListQuerySchema,
  teamQuerySchema,
  updateTeamSchema,
} from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { TeamsController } from '../controllers/teams.controller.js';

export function teamRoutes(controller: TeamsController): RouteDefinition[] {
  const access = PERMISSIONS.TEAMS_MANAGE;
  return [
    defineRoute({
      method: 'get',
      path: '/teams',
      access,
      schemas: { query: teamListQuerySchema },
      handle: ({ query, res }) => controller.list(query, res),
    }),
    defineRoute({
      method: 'get',
      path: '/teams/options',
      access,
      handle: ({ res }) => controller.options(res),
    }),
    defineRoute({
      method: 'post',
      path: '/teams',
      access,
      schemas: { body: createTeamSchema },
      handle: ({ body, res }) => controller.create(body, res),
    }),
    defineRoute({
      method: 'patch',
      path: '/teams/:id',
      access,
      schemas: { params: idParamsSchema, body: updateTeamSchema },
      handle: ({ params, body, res }) => controller.update(params.id, body, res),
    }),
    defineRoute({
      method: 'get',
      path: '/team/members',
      access: PERMISSIONS.TEAM_ENTRIES_VIEW,
      schemas: { query: teamQuerySchema },
      handle: ({ auth, query, res }) => controller.members(auth, query, res),
    }),
  ];
}
