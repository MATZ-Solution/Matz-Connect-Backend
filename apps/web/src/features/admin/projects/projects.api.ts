import type { CreateProjectInput, ProjectDto, UpdateProjectInput } from '@matz/shared';
import { createResource } from '../resource';

export const projectResource = createResource<ProjectDto, CreateProjectInput, UpdateProjectInput>({
  name: 'projects',
});
