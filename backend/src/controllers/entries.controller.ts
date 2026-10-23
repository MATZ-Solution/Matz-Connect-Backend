import type {
  EntryData,
  EntryListQuery,
  SaveEntryResponse,
  TeamEntryListQuery,
} from '@matz/shared';
import type { Response } from 'express';
import type { AuthContext } from '../utils/auth-context.js';
import { sendData, sendNoContent, sendPage } from '../utils/respond.js';
import type { EntriesService, SavedEntry } from '../services/entries.service.js';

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

  async listForTeamMember(
    auth: AuthContext,
    memberId: string,
    query: TeamEntryListQuery,
    res: Response,
  ): Promise<void> {
    sendPage(res, await this.entries.listForTeamMember(auth, memberId, query));
  }

  async listForEmployee(employeeId: string, query: EntryListQuery, res: Response): Promise<void> {
    sendPage(res, await this.entries.listForEmployee(employeeId, query));
  }

  async correct(
    actor: AuthContext,
    employeeId: string,
    entryId: string,
    input: EntryData,
    res: Response,
  ): Promise<void> {
    res.json(toResponse(await this.entries.correct(actor, employeeId, entryId, input)));
  }

  async removeAsAdmin(
    actor: AuthContext,
    employeeId: string,
    entryId: string,
    res: Response,
  ): Promise<void> {
    await this.entries.removeAsAdmin(actor, employeeId, entryId);
    sendNoContent(res);
  }
}
