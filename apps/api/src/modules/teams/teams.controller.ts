import type { CreateTeamData, TeamListQuery, UpdateTeamData } from '@matz/shared';
import type { Response } from 'express';
import { sendData, sendPage } from '../../core/http/respond.js';
import type { TeamsService } from './teams.service.js';

export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  async list(query: TeamListQuery, res: Response): Promise<void> {
    sendPage(res, await this.teams.list(query));
  }

  async options(res: Response): Promise<void> {
    sendData(res, await this.teams.options());
  }

  async create(input: CreateTeamData, res: Response): Promise<void> {
    sendData(res, await this.teams.create(input), 201);
  }

  async update(id: string, changes: UpdateTeamData, res: Response): Promise<void> {
    sendData(res, await this.teams.update(id, changes));
  }
}
