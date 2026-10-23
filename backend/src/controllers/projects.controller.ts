import type { CreateProjectData, ProjectListQuery, UpdateProjectData } from '@matz/shared';
import type { Response } from 'express';
import { sendData, sendPage } from '../utils/respond.js';
import type { ProjectsService } from '../services/projects.service.js';

export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  async list(query: ProjectListQuery, res: Response): Promise<void> {
    sendPage(res, await this.projects.list(query));
  }

  async create(input: CreateProjectData, res: Response): Promise<void> {
    sendData(res, await this.projects.create(input), 201);
  }

  async update(id: string, changes: UpdateProjectData, res: Response): Promise<void> {
    sendData(res, await this.projects.update(id, changes));
  }
}
