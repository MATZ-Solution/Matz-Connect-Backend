import type { CreateSkillInput, SkillDto, UpdateSkillInput } from '@matz/shared';
import { createResource } from '../../pages/admin/resource';

/**
 * The Admin's view of every skill (ADM11). Creating here makes a company skill (DEC-068);
 * employees add their own while logging, through `useCreateOwnSkill` in entries.api.ts.
 */
export const skillResource = createResource<SkillDto, CreateSkillInput, UpdateSkillInput>({
  name: 'skills',
});
