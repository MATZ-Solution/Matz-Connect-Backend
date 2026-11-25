import { FIELD_LIMITS, SKILL_STATUSES, type SkillStatus } from '@matz/shared';
import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export interface Skill {
  _id: Types.ObjectId;
  name: string;
  /** DEC-032: the employee whose skill this is. Null for a company skill from before they were personal. */
  ownerId: Types.ObjectId | null;
  /** Free text such as "AI / ML" or "MERN / Dev" (Section 3). */
  category: string;
  status: SkillStatus;
  createdAt: Date;
  updatedAt: Date;
}

const skillSchema = new Schema<Skill>(
  {
    name: { type: String, required: true, trim: true, maxlength: FIELD_LIMITS.nameMaxLength },
    ownerId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: FIELD_LIMITS.categoryMaxLength,
    },
    status: { type: String, enum: [...SKILL_STATUSES], required: true, default: 'active' },
  },
  { timestamps: true, collection: 'skills' },
);

// DR01, DEC-032: an employee's skill names are unique ignoring letter case; two employees may
// each have a skill of the same name.
skillSchema.index(
  { ownerId: 1, name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
);
skillSchema.index({ category: 1 });
skillSchema.index({ status: 1 });

export const SkillModel = model<Skill>('Skill', skillSchema);
export type SkillDocument = HydratedDocument<Skill>;
