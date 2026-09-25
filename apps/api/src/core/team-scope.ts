import { PERMISSIONS, hasPermission } from '@matz/shared';
import type { AuthContext } from './auth-context.js';
import { Errors } from './errors.js';

/**
 * Section 8 data scope for team data. Admins may see every team; Team Leads always get their
 * own team, and asking for any other team is refused (TL01, TL04, TL05).
 */

/** For views of one team: an Admin must choose it (D20). */
export function requireTeamScope(auth: AuthContext, requestedTeamId: string | undefined): string {
  const teamId = resolveTeamScope(auth, requestedTeamId);
  if (!teamId) throw Errors.invalidField('teamId', 'Choose a team');
  return teamId;
}

/** For views that may cover the company: null means every team, which only an Admin can get. */
export function resolveTeamScope(
  auth: AuthContext,
  requestedTeamId: string | undefined,
): string | null {
  if (hasPermission(auth.role, PERMISSIONS.COMPANY_DASHBOARD_VIEW)) return requestedTeamId ?? null;
  if (!auth.teamId || (requestedTeamId && requestedTeamId !== auth.teamId)) {
    throw Errors.forbidden();
  }
  return auth.teamId;
}
