import { PERMISSIONS, auditLogQuerySchema } from '@matz/shared';
import { sendPage } from '../../core/http/respond.js';
import { defineRoute, type RouteDefinition } from '../../core/http/route.js';
import type { AuditService } from './audit.service.js';

/** ADM13: the Audit Log page, for Admins only. There are deliberately no write routes. */
export function auditRoutes(audit: AuditService): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/audit-log',
      access: PERMISSIONS.AUDIT_LOG_VIEW,
      schemas: { query: auditLogQuerySchema },
      handle: async ({ query, res }) => sendPage(res, await audit.list(query)),
    }),
  ];
}
