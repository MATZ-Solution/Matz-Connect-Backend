import type {
  ChangePasswordData,
  ForgotPasswordData,
  LoginData,
  SetPasswordData,
} from '@matz/shared';
import type { Request, Response } from 'express';
import type { AuthContext } from '../utils/auth-context.js';
import { AppError } from '../utils/errors.js';
import { sendData, sendNoContent } from '../utils/respond.js';
import type { AuthService } from '../services/auth.service.js';
import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
  type RefreshCookieSettings,
} from '../utils/refresh-cookie.js';

const RESET_REQUESTED =
  'If an account exists for that email, we have sent a link to choose a new password.';

/** HTTP adapter for sign-in and password links: cookies and status codes live here, rules in AuthService. */
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookie: RefreshCookieSettings,
  ) {}

  async login(credentials: LoginData, req: Request, res: Response): Promise<void> {
    const result = await this.auth.login(credentials, req.get('user-agent'));
    if (result.refreshToken) setRefreshCookie(res, result.refreshToken, this.cookie);
    sendData(res, result.session);
  }

  async refresh(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.auth.refresh(readRefreshCookie(req));
      if (result.refreshToken) setRefreshCookie(res, result.refreshToken, this.cookie);
      sendData(res, result.session);
    } catch (error) {
      // A refresh token that no longer works is removed, so the browser stops sending it.
      if (error instanceof AppError && error.status === 401) clearRefreshCookie(res, this.cookie);
      throw error;
    }
  }

  async logout(req: Request, res: Response): Promise<void> {
    await this.auth.logout(readRefreshCookie(req));
    clearRefreshCookie(res, this.cookie);
    sendNoContent(res);
  }

  async me(auth: AuthContext, res: Response): Promise<void> {
    sendData(res, await this.auth.currentUser(auth.employeeId));
  }

  async forgotPassword({ email }: ForgotPasswordData, res: Response): Promise<void> {
    await this.auth.requestPasswordReset(email);
    sendData(res, { message: RESET_REQUESTED }, 202);
  }

  async setPassword(input: SetPasswordData, res: Response): Promise<void> {
    await this.auth.setPassword(input);
    sendNoContent(res);
  }

  async changePassword(auth: AuthContext, input: ChangePasswordData, res: Response): Promise<void> {
    await this.auth.changePassword(auth, input);
    sendNoContent(res);
  }
}
