import { z } from 'zod';
import { TEAM_STATUSES } from '../domain/team.js';
import { NO_CHANGES_MESSAGE, createListQuerySchema, hasAnyField, nameSchema } from './common.js';

export const createTeamSchema = z.object({ name: nameSchema });

export const updateTeamSchema = z
  .object({ name: nameSchema, status: z.enum(TEAM_STATUSES) })
  .partial()
  .refine(hasAnyField, NO_CHANGES_MESSAGE);

export const TEAM_SORT_FIELDS = ['name', 'createdAt'] as const;

export const teamListQuerySchema = createListQuerySchema(TEAM_SORT_FIELDS).extend({
  status: z.enum(TEAM_STATUSES).optional(),
});

export type CreateTeamInput = z.input<typeof createTeamSchema>;
export type CreateTeamData = z.output<typeof createTeamSchema>;
export type UpdateTeamInput = z.input<typeof updateTeamSchema>;
export type UpdateTeamData = z.output<typeof updateTeamSchema>;
export type TeamListQuery = z.output<typeof teamListQuerySchema>;
