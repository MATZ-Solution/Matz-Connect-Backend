import { z } from 'zod';
import { PROJECT_STATUSES } from '../domain/project.js';
import {
  NO_CHANGES_MESSAGE,
  createListQuerySchema,
  hasAnyField,
  nameSchema,
  objectIdSchema,
} from './common.js';

const projectFields = {
  name: nameSchema,
  teamId: objectIdSchema,
  status: z.enum(PROJECT_STATUSES),
};

export const createProjectSchema = z.object({
  ...projectFields,
  status: projectFields.status.default('active'),
});

export const updateProjectSchema = z
  .object(projectFields)
  .partial()
  .refine(hasAnyField, NO_CHANGES_MESSAGE);

export const PROJECT_SORT_FIELDS = ['name', 'createdAt'] as const;

export const projectListQuerySchema = createListQuerySchema(PROJECT_SORT_FIELDS).extend({
  status: z.enum(PROJECT_STATUSES).optional(),
  teamId: objectIdSchema.optional(),
});

export type CreateProjectInput = z.input<typeof createProjectSchema>;
export type CreateProjectData = z.output<typeof createProjectSchema>;
export type UpdateProjectInput = z.input<typeof updateProjectSchema>;
export type UpdateProjectData = z.output<typeof updateProjectSchema>;
export type ProjectListQuery = z.output<typeof projectListQuerySchema>;
