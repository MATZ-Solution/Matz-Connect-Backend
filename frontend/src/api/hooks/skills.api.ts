import type { CreateSkillInput, SkillDto, UpdateSkillInput } from '@matz/shared';
import { createResource } from '../../pages/admin/resource';

export const skillResource = createResource<SkillDto, CreateSkillInput, UpdateSkillInput>({
  name: 'skills',
});
