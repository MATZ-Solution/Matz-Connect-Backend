import { PERMISSIONS, type ItemResponse, type TeamMemberDto } from '@matz/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../core/api/client';
import { useAuth } from '../../core/auth/AuthProvider';

/** Team Members (TL03): a Team Lead's own team, or the team an Admin chose (D20). */
export function useTeamMembers(teamId: string | undefined, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['team-members', teamId ?? 'own'],
    queryFn: async () =>
      (
        await apiRequest<ItemResponse<TeamMemberDto[]>>('GET', '/team/members', {
          query: { teamId },
        })
      ).data,
    enabled: options.enabled ?? true,
  });
}

/**
 * D20: in the Team area, an Admin (who may see every team) chooses a team; a Team Lead always
 * sees their own. Mirrors the server's team-scope rule.
 */
export function useChoosesTeam(): boolean {
  return useAuth().can(PERMISSIONS.COMPANY_DASHBOARD_VIEW);
}
