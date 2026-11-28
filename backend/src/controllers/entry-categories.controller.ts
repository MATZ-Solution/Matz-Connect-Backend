import type { CreateEntryCategoryData } from '@matz/shared';
import type { Response } from 'express';
import { sendData, sendNoContent } from '../utils/respond.js';
import type { EntryCategoriesService } from '../services/entry-categories.service.js';

export class EntryCategoriesController {
  constructor(private readonly categories: EntryCategoriesService) {}

  async create(input: CreateEntryCategoryData, res: Response): Promise<void> {
    sendData(res, await this.categories.create(input), 201);
  }

  async remove(id: string, res: Response): Promise<void> {
    await this.categories.remove(id);
    sendNoContent(res);
  }
}
