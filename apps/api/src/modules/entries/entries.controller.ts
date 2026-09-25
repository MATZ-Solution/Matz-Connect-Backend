import type { EntryData, EntryListQuery, SaveEntryResponse } from '@matz/shared';
import type { Response } from 'express';
import type { AuthContext } from '../../core/auth-context.js';
import { sendData, sendNoContent, sendPage } from '../../core/http/respond.js';
import type { EntriesService, SavedEntry } from './entries.service.js';

function toResponse(saved: SavedEntry): SaveEntryResponse {
  return {
    data: saved.entry,
    meta: { dayTotalHours: saved.dayTotalHours, warnings: saved.warnings },
  };
}

export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  async list(auth: AuthContext, query: EntryListQuery, res: Response): Promise<void> {
    sendPage(res, await this.entries.listOwn(auth, query));
  }

  async filters(auth: AuthContext, res: Response): Promise<void> {
    sendData(res, await this.entries.ownFilters(auth));
  }

  async options(auth: AuthContext, res: Response): Promise<void> {
    sendData(res, await this.entries.entryOptions(auth));
  }

  async create(auth: AuthContext, input: EntryData, res: Response): Promise<void> {
    res.status(201).json(toResponse(await this.entries.createOwn(auth, input)));
  }

  async replace(auth: AuthContext, id: string, input: EntryData, res: Response): Promise<void> {
    res.json(toResponse(await this.entries.replaceOwn(auth, id, input)));
  }

  async remove(auth: AuthContext, id: string, res: Response): Promise<void> {
    await this.entries.deleteOwn(auth, id);
    sendNoContent(res);
  }
}
