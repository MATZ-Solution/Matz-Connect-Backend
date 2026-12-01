import type { NewEntriesQuery } from '@matz/shared';
import type { Response } from 'express';
import type { NotificationsService } from '../services/notifications.service.js';
import type { AuthContext } from '../utils/auth-context.js';
import { sendData } from '../utils/respond.js';

export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  async newEntries(auth: AuthContext, query: NewEntriesQuery, res: Response): Promise<void> {
    sendData(res, await this.notifications.newEntries(auth, query));
  }

  async today(auth: AuthContext, res: Response): Promise<void> {
    sendData(res, await this.notifications.today(auth));
  }
}
