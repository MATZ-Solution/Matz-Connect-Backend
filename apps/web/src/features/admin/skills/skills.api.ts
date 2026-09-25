import type { CreateSkillInput, SkillDto, UpdateSkillInput } from '@matz/shared';
import { createResource } from '../resource';

export const skillResource = createResource<SkillDto, CreateSkillInput, UpdateSkillInput>({
  name: 'skills',
});
