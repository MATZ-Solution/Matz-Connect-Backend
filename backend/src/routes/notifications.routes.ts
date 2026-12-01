import { PERMISSIONS, newEntriesQuerySchema } from '@matz/shared';
import type { NotificationsController } from '../controllers/notifications.controller.js';
import { defineRoute, type RouteDefinition } from '../utils/route.js';

export function notificationRoutes(controller: NotificationsController): RouteDefinition[] {
  return [
    // DEC-069: only those who may already see colleagues' entries are told about new ones.
    defineRoute({
      method: 'get',
      path: '/notifications/new-entries',
      access: PERMISSIONS.TEAM_ENTRIES_VIEW,
      schemas: { query: newEntriesQuerySchema },
      handle: ({ auth, query, res }) => controller.newEntries(auth, query, res),
    }),
    // DEC-072: the bell's list, with the same permission and the same scope.
    defineRoute({
      method: 'get',
      path: '/notifications/today',
      access: PERMISSIONS.TEAM_ENTRIES_VIEW,
      handle: ({ auth, res }) => controller.today(auth, res),
    }),
  ];
}
