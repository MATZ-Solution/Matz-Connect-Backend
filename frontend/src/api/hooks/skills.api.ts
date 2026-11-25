import type { SkillDto, UpdateSkillInput } from '@matz/shared';
import { createResource } from '../../pages/admin/resource';

/**
 * The Admin's view of every skill (ADM11). Skills are added by employees while logging (DEC-032),
 * so there is no Admin create; `useCreateOwnSkill` in entries.api.ts is where they come from.
 */
export const skillResource = createResource<SkillDto, never, UpdateSkillInput>({
  name: 'skills',
});
