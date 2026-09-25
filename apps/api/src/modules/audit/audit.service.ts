import type { AuditAction, AuditTargetType } from '@matz/shared';
import type { ClientSession } from 'mongoose';
import { AuditLogModel } from './audit-log.model.js';

export interface AuditEntry {
  actorId: string;
  action: AuditAction;
  target: { type: AuditTargetType; id: string };
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

/** Writes audit records (D11) inside the caller's transaction, so a change and its record commit together. */
export class AuditService {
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
        },
      ],
      { session },
    );
  }
}
