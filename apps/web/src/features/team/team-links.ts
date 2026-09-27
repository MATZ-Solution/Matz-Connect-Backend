import type { RouteTab } from '../../components/layout/RouteTabs';

/** Team-area links keep the team an Admin chose (D20), so the next screen shows the same team. */
export function teamSearch(teamId: string | undefined): string {
  return teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
}

/** A member's two views for a Team Lead: what they logged (TL04) and their overview (TL06). */
export function memberTabs(memberId: string, teamId: string | undefined): RouteTab[] {
  const search = teamSearch(teamId);
  return [
    { value: 'overview', label: 'Overview', to: `/team/members/${memberId}/overview${search}` },
    { value: 'history', label: 'History', to: `/team/members/${memberId}${search}` },
  ];
}
