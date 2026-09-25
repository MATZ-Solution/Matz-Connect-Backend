import { FIELD_LIMITS, PROJECT_STATUSES, type ProjectStatus } from '@matz/shared';
import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export interface Project {
  _id: Types.ObjectId;
  name: string;
  teamId: Types.ObjectId;
  status: ProjectStatus;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<Project>(
  {
    name: { type: String, required: true, trim: true, maxlength: FIELD_LIMITS.nameMaxLength },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', required: true },
    status: { type: String, enum: [...PROJECT_STATUSES], required: true, default: 'active' },
  },
  { timestamps: true, collection: 'projects' },
);

// DR01: project names are unique within a team, ignoring letter case.
projectSchema.index(
  { teamId: 1, name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
);
projectSchema.index({ status: 1 });

export const ProjectModel = model<Project>('Project', projectSchema);
export type ProjectDocument = HydratedDocument<Project>;
