import type {
  CreateTeamInput,
  EntityRef,
  ItemResponse,
  TeamDto,
  UpdateTeamInput,
} from '@matz/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../core/api/client';
import { createResource } from '../resource';

const TEAM_OPTIONS_KEY = 'team-options';

export const teamResource = createResource<TeamDto, CreateTeamInput, UpdateTeamInput>({
  name: 'teams',
  alsoInvalidates: [TEAM_OPTIONS_KEY],
});

/** Active teams for dropdowns, fetched live so a new team is selectable at once (Section 6). */
export function useTeamOptions() {
  return useQuery({
    queryKey: [TEAM_OPTIONS_KEY],
    queryFn: async () =>
      (await apiRequest<ItemResponse<EntityRef[]>>('GET', '/teams/options')).data,
  });
}
