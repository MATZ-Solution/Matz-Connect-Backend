import { PERMISSIONS, pushRemovalSchema, pushSubscriptionSchema } from '@matz/shared';
import type { PhoneAlertsController } from '../controllers/phone-alerts.controller.js';
import { defineRoute, type RouteDefinition } from '../utils/route.js';

/** DEC-081: alerts on the Admin's phone. Only the Admin may turn them on; anyone may turn them off. */
export function phoneAlertRoutes(controller: PhoneAlertsController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/notifications/push/key',
      access: PERMISSIONS.PHONE_ALERTS_MANAGE,
      handle: ({ res }) => controller.key(res),
    }),
    defineRoute({
      method: 'put',
      path: '/notifications/push/subscription',
      access: PERMISSIONS.PHONE_ALERTS_MANAGE,
      schemas: { body: pushSubscriptionSchema },
      handle: ({ auth, body, res }) => controller.register(auth, body, res),
    }),
    // Also for a Team Lead or employee: a phone an Admin used must stop alerting once someone else
    // signs in on it.
    defineRoute({
      method: 'delete',
      path: '/notifications/push/subscription',
      access: 'authenticated',
      schemas: { body: pushRemovalSchema },
      handle: ({ body, res }) => controller.remove(body, res),
    }),
  ];
}
