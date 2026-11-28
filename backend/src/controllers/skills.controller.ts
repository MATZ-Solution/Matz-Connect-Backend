import type {
  CreateOwnSkillData,
  CreateSkillData,
  SkillListQuery,
  UpdateSkillData,
} from '@matz/shared';
import type { Response } from 'express';
import type { AuthContext } from '../utils/auth-context.js';
import { sendData, sendPage } from '../utils/respond.js';
import type { SkillsService } from '../services/skills.service.js';

export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  async list(query: SkillListQuery, res: Response): Promise<void> {
    sendPage(res, await this.skills.list(query));
  }

  async createCompany(input: CreateSkillData, res: Response): Promise<void> {
    sendData(res, await this.skills.createCompany(input), 201);
  }

  async createOwn(auth: AuthContext, input: CreateOwnSkillData, res: Response): Promise<void> {
    sendData(res, await this.skills.createOwn(auth, input), 201);
  }

  async update(id: string, changes: UpdateSkillData, res: Response): Promise<void> {
    sendData(res, await this.skills.update(id, changes));
  }
}
