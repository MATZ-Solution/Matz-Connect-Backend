/** Team-area links keep the team an Admin chose (D20), so the next screen shows the same team. */
export function teamSearch(teamId: string | undefined): string {
  return teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
}
