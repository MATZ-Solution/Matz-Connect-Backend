import { FIELD_LIMITS, SKILL_STATUSES, type SkillStatus } from '@matz/shared';
import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export interface Skill {
  _id: Types.ObjectId;
  name: string;
  /** Free text such as "AI / ML" or "MERN / Dev" (Section 3). */
  category: string;
  status: SkillStatus;
  createdAt: Date;
  updatedAt: Date;
}

const skillSchema = new Schema<Skill>(
  {
    name: { type: String, required: true, trim: true, maxlength: FIELD_LIMITS.nameMaxLength },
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

// DR01: skill names are unique ignoring letter case.
skillSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
skillSchema.index({ category: 1 });
skillSchema.index({ status: 1 });

export const SkillModel = model<Skill>('Skill', skillSchema);
export type SkillDocument = HydratedDocument<Skill>;
