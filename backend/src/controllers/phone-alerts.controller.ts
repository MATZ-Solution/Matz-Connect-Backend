import type { PushRemovalInput, PushSubscriptionInput } from '@matz/shared';
import type { Response } from 'express';
import type { PhoneAlertsService } from '../services/phone-alerts.service.js';
import type { AuthContext } from '../utils/auth-context.js';
import { sendData, sendNoContent } from '../utils/respond.js';

export class PhoneAlertsController {
  constructor(private readonly alerts: PhoneAlertsService) {}

  key(res: Response): void {
    sendData(res, this.alerts.publicKey());
  }

  async register(auth: AuthContext, input: PushSubscriptionInput, res: Response): Promise<void> {
    await this.alerts.register(auth, input);
    sendNoContent(res);
  }

  async remove(input: PushRemovalInput, res: Response): Promise<void> {
    await this.alerts.remove(input.endpoint);
    sendNoContent(res);
  }
}
