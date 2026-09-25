import {
  AUDIT_ACTIONS,
  AUDIT_TARGET_TYPES,
  type AuditAction,
  type AuditTargetType,
} from '@matz/shared';
import { Schema, model, type Types } from 'mongoose';

export interface AuditLog {
  _id: Types.ObjectId;
  actorId: Types.ObjectId;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: Types.ObjectId;
  /** Only the fields that changed, before and after (D11). */
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  /**
   * How the target read when the change was made, e.g. "Ali Raza · 2026-09-22 09:00–10:30",
   * so the log stays readable after an entry is deleted.
   */
  targetLabel: string | null;
  createdAt: Date;
}

const auditLogSchema = new Schema<AuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    action: { type: String, enum: Object.values(AUDIT_ACTIONS), required: true },
    targetType: { type: String, enum: [...AUDIT_TARGET_TYPES], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    targetLabel: { type: String, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'audit_logs',
    versionKey: false,
  },
);

// 17.3: audit records are looked up by date and by target.
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

// D11, NFR11: records cannot be edited or deleted through the application.
const IMMUTABLE = 'Audit records cannot be changed or deleted (D11).';
function refuseChange(): never {
  throw new Error(IMMUTABLE);
}
auditLogSchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'],
  refuseChange,
);
auditLogSchema.pre(['deleteMany', 'findOneAndDelete'], refuseChange);
auditLogSchema.pre('deleteOne', { document: true, query: true }, refuseChange);
auditLogSchema.pre('save', function () {
  if (!this.isNew) refuseChange();
});

export const AuditLogModel = model<AuditLog>('AuditLog', auditLogSchema);
