import {
  PERMISSIONS,
  exportParamsSchema,
  exportQuerySchema,
  reportQuerySchema,
} from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { ReportsController } from '../controllers/reports.controller.js';

export function reportRoutes(controller: ReportsController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/reports/company-dashboard',
      access: PERMISSIONS.COMPANY_DASHBOARD_VIEW,
      schemas: { query: reportQuerySchema },
      handle: ({ query, res }) => controller.companyDashboard(query, res),
    }),
    defineRoute({
      method: 'get',
      path: '/reports/team-dashboard',
      access: PERMISSIONS.TEAM_DASHBOARD_VIEW,
      schemas: { query: reportQuerySchema },
      handle: ({ auth, query, res }) => controller.teamDashboard(auth, query, res),
    }),
    defineRoute({
      method: 'get',
      path: '/reports/:kind/export',
      access: PERMISSIONS.REPORTS_EXPORT,
      schemas: { params: exportParamsSchema, query: exportQuerySchema },
      handle: ({ auth, params, query, res }) => controller.export(auth, params.kind, query, res),
    }),
  ];
}
