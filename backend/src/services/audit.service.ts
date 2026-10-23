import {
  addDays,
  startOfDayInZone,
  type AuditAction,
  type AuditLogQuery,
  type AuditRecordDto,
  type AuditTargetType,
} from '@matz/shared';
import type { ClientSession, QueryFilter, Types } from 'mongoose';
import { paginate, type Page } from '../database/pagination.js';
import { EmployeeModel } from '../models/employee.model.js';
import { AuditLogModel, type AuditLog } from '../models/audit-log.model.js';

export interface AuditEntry {
  actorId: string;
  action: AuditAction;
  target: { type: AuditTargetType; id: string };
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  targetLabel?: string;
}

/**
 * Writes audit records (D11) inside the caller's transaction, so a change and its record commit
 * together, and reads them for the Audit Log page (ADM13). Records are never changed.
 */
export class AuditService {
  constructor(private readonly companyTimezone: string) {}

  async record(entry: AuditEntry, session: ClientSession): Promise<void> {
    await AuditLogModel.create(
      [
        {
          actorId: entry.actorId,
          action: entry.action,
          targetType: entry.target.type,
          targetId: entry.target.id,
          before: entry.before,
          after: entry.after,
          targetLabel: entry.targetLabel ?? null,
        },
      ],
      { session },
    );
  }

  async list(query: AuditLogQuery): Promise<Page<AuditRecordDto>> {
    const filter: QueryFilter<AuditLog> = {};
    if (query.action) filter.action = query.action;
    if (query.from || query.to) {
      // Dates are calendar days in the company timezone; records are stored in UTC (DR04).
      filter.createdAt = {
        ...(query.from && { $gte: startOfDayInZone(query.from, this.companyTimezone) }),
        ...(query.to && { $lt: startOfDayInZone(addDays(query.to, 1), this.companyTimezone) }),
      };
    }
    const direction = query.sort === 'createdAt' ? 1 : -1;

    const page = await paginate(query, {
      count: () => AuditLogModel.countDocuments(filter),
      fetch: (skip, limit) =>
        AuditLogModel.find(filter)
          .sort({ createdAt: direction, _id: direction })
          .skip(skip)
          .limit(limit)
          .lean(),
    });

    const names = await employeeNames([
      ...page.items.map((record) => record.actorId),
      ...page.items
        .filter((record) => record.targetType === 'employee')
        .map((record) => record.targetId),
    ]);
    return {
      items: page.items.map((record) => ({
        id: record._id.toString(),
        action: record.action,
        actor: {
          id: record.actorId.toString(),
          name: names.get(record.actorId.toString()) ?? 'Unknown',
        },
        target: {
          type: record.targetType,
          id: record.targetId.toString(),
          label:
            (record.targetType === 'employee'
              ? names.get(record.targetId.toString())
              : undefined) ??
            record.targetLabel ??
            record.targetId.toString(),
        },
        before: record.before,
        after: record.after,
        createdAt: record.createdAt.toISOString(),
      })),
      meta: page.meta,
    };
  }
}

async function employeeNames(ids: Types.ObjectId[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const employees = await EmployeeModel.find({ _id: { $in: ids } })
    .select('name')
    .lean();
  return new Map(employees.map((employee) => [employee._id.toString(), employee.name]));
}
