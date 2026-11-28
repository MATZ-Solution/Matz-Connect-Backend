import { z } from 'zod';
import { DEFAULT_SKILL_CATEGORY, SKILL_STATUSES } from '../domain/skill.js';
import { FIELD_LIMITS } from '../policy.js';
import { NO_CHANGES_MESSAGE, createListQuerySchema, hasAnyField, nameSchema } from './common.js';

export const categorySchema = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(FIELD_LIMITS.categoryMaxLength, `Use at most ${FIELD_LIMITS.categoryMaxLength} characters`);

const skillFields = {
  name: nameSchema,
  category: categorySchema,
  status: z.enum(SKILL_STATUSES),
};

/** DEC-032: an employee adds a skill of their own with just a name; it starts Active. */
export const createSkillSchema = z.object({
  name: nameSchema,
  category: categorySchema.default(DEFAULT_SKILL_CATEGORY),
});
/** An employee's own skill takes the same details as a company one. */
export const createOwnSkillSchema = createSkillSchema;

export const updateSkillSchema = z
  .object(skillFields)
  .partial()
  .refine(hasAnyField, NO_CHANGES_MESSAGE);

export const SKILL_SORT_FIELDS = ['name', 'category', 'createdAt'] as const;

export const skillListQuerySchema = createListQuerySchema(SKILL_SORT_FIELDS).extend({
  status: z.enum(SKILL_STATUSES).optional(),
  category: categorySchema.optional(),
});

export type CreateOwnSkillInput = z.input<typeof createOwnSkillSchema>;
export type CreateOwnSkillData = z.output<typeof createOwnSkillSchema>;
export type CreateSkillInput = z.input<typeof createSkillSchema>;
export type CreateSkillData = z.output<typeof createSkillSchema>;
export type UpdateSkillInput = z.input<typeof updateSkillSchema>;
export type UpdateSkillData = z.output<typeof updateSkillSchema>;
export type SkillListQuery = z.output<typeof skillListQuerySchema>;
