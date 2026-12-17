import type { ReportQuery } from '@matz/shared';
import type { Response } from 'express';
import type { AuthContext } from '../utils/auth-context.js';
import { sendData } from '../utils/respond.js';
import type { ProfileService } from '../services/profile.service.js';

export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  /** EMP18: the caller's own profile. */
  async mine(auth: AuthContext, query: ReportQuery, res: Response): Promise<void> {
    sendData(res, await this.profiles.forSelf(auth, query));
  }

  /** DEC-086: the caller's own personal details, to read. */
  async myDetails(auth: AuthContext, res: Response): Promise<void> {
    sendData(res, await this.profiles.detailsOf(auth.employeeId));
  }

  /** TL06: a member of the viewer's team. */
  async ofTeamMember(
    auth: AuthContext,
    memberId: string,
    query: ReportQuery,
    res: Response,
  ): Promise<void> {
    sendData(res, await this.profiles.forTeamMember(auth, memberId, query));
  }

  /** ADM16: any employee. */
  async ofEmployee(employeeId: string, query: ReportQuery, res: Response): Promise<void> {
    sendData(res, await this.profiles.forEmployee(employeeId, query));
  }
}
