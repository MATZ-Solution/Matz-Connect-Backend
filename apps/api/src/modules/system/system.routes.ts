import type { AppSettingsDto } from '@matz/shared';
import { isDatabaseReachable } from '../../core/db/connection.js';
import { sendData } from '../../core/http/respond.js';
import { defineRoute, type RouteDefinition } from '../../core/http/route.js';

/** Health check for the uptime monitor (NFR17), and settings the web app needs (D05). */
export function systemRoutes(settings: AppSettingsDto): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/health',
      access: 'public',
      handle: async ({ res }) => {
        const databaseUp = await isDatabaseReachable();
        res
          .status(databaseUp ? 200 : 503)
          .json({ status: databaseUp ? 'ok' : 'degraded', database: databaseUp ? 'up' : 'down' });
      },
    }),
    defineRoute({
      method: 'get',
      path: '/settings',
      access: 'authenticated',
      handle: ({ res }) => sendData(res, settings),
    }),
  ];
}
