import { z } from 'zod';
import { ENTRY_TYPE_LABELS } from '../domain/entry.js';
import { nameSchema } from './common.js';

/** The two tiles every Admin always has; a new category cannot take either name (DEC-040). */
export const PERMANENT_CATEGORY_NAMES: readonly string[] = [
  ENTRY_TYPE_LABELS.team_talk,
  ENTRY_TYPE_LABELS.other,
];

export const createEntryCategorySchema = z.object({
  name: nameSchema.refine(
    (name) => !PERMANENT_CATEGORY_NAMES.some((fixed) => fixed.toLowerCase() === name.toLowerCase()),
    'That name is already one of the permanent choices',
  ),
});

export type CreateEntryCategoryInput = z.input<typeof createEntryCategorySchema>;
export type CreateEntryCategoryData = z.output<typeof createEntryCategorySchema>;
