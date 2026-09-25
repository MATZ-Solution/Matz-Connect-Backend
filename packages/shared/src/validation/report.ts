import { z } from 'zod';
import { AUDIT_ACTION_VALUES } from '../domain/audit.js';
import { EXPORT_FORMATS, EXPORT_KINDS } from '../domain/report.js';
import { calendarDateSchema, createListQuerySchema, objectIdSchema } from './common.js';

const dateRange = {
  from: calendarDateSchema.optional(),
  to: calendarDateSchema.optional(),
};

function rangeInOrder(query: { from?: string | undefined; to?: string | undefined }): boolean {
  return !query.from || !query.to || query.from <= query.to;
}

const RANGE_ORDER = { path: ['to'], message: 'End date must be on or after the start date' };

/**
 * Dashboards and reports (Section 7). A missing range means "this month", worked out on the
 * server in the company timezone. `teamId` is honoured only for callers who may see that team.
 */
export const reportQuerySchema = z
  .object({ ...dateRange, teamId: objectIdSchema.optional() })
  .refine(rangeInOrder, RANGE_ORDER);

export const exportQuerySchema = z
  .object({ ...dateRange, teamId: objectIdSchema.optional(), format: z.enum(EXPORT_FORMATS) })
  .refine(rangeInOrder, RANGE_ORDER);

export const exportParamsSchema = z.object({ kind: z.enum(EXPORT_KINDS) });

/** Team area pages (D20): Admins choose a team; Team Leads always get their own. */
export const teamQuerySchema = z.object({ teamId: objectIdSchema.optional() });

export const auditLogQuerySchema = createListQuerySchema(['createdAt'])
  .extend({ ...dateRange, action: z.enum(AUDIT_ACTION_VALUES).optional() })
  .refine(rangeInOrder, RANGE_ORDER);

export type ReportQuery = z.output<typeof reportQuerySchema>;
export type ExportQuery = z.output<typeof exportQuerySchema>;
export type TeamQuery = z.output<typeof teamQuerySchema>;
export type AuditLogQuery = z.output<typeof auditLogQuerySchema>;
