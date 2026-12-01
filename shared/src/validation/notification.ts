import { z } from 'zod';

/** DEC-069: entries logged since a moment. Without one, only the moment of looking comes back. */
export const newEntriesQuerySchema = z.object({
  after: z.iso.datetime({ error: 'Give a date and time' }).optional(),
});

export type NewEntriesQuery = z.output<typeof newEntriesQuerySchema>;
