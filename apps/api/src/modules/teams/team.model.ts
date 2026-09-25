import { FIELD_LIMITS, TEAM_STATUSES, type TeamStatus } from '@matz/shared';
import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export interface Team {
  _id: Types.ObjectId;
  name: string;
  status: TeamStatus;
  createdAt: Date;
  updatedAt: Date;
}

const teamSchema = new Schema<Team>(
  {
    name: { type: String, required: true, trim: true, maxlength: FIELD_LIMITS.nameMaxLength },
    status: { type: String, enum: [...TEAM_STATUSES], required: true, default: 'active' },
  },
  { timestamps: true, collection: 'teams' },
);

// DR01: team names are unique ignoring letter case (collation strength 2).
teamSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
teamSchema.index({ status: 1 });

export const TeamModel = model<Team>('Team', teamSchema);
export type TeamDocument = HydratedDocument<Team>;
