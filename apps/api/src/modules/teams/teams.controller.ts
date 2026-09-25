import type { CreateTeamData, TeamListQuery, TeamQuery, UpdateTeamData } from '@matz/shared';
import type { Response } from 'express';
import type { AuthContext } from '../../core/auth-context.js';
import { sendData, sendPage } from '../../core/http/respond.js';
import { requireTeamScope } from '../../core/team-scope.js';
import type { TeamsService } from './teams.service.js';

export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  async list(query: TeamListQuery, res: Response): Promise<void> {
    sendPage(res, await this.teams.list(query));
  }

  async options(res: Response): Promise<void> {
    sendData(res, await this.teams.options());
  }

  /** TL03: a Team Lead sees their own team; an Admin chooses one (D20). */
  async members(auth: AuthContext, query: TeamQuery, res: Response): Promise<void> {
    sendData(res, await this.teams.members(requireTeamScope(auth, query.teamId)));
  }

  async create(input: CreateTeamData, res: Response): Promise<void> {
    sendData(res, await this.teams.create(input), 201);
  }

  async update(id: string, changes: UpdateTeamData, res: Response): Promise<void> {
    sendData(res, await this.teams.update(id, changes));
  }
}
