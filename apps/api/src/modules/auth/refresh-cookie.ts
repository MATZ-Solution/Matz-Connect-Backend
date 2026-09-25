import { API_BASE_PATH } from '@matz/shared';
import type { CookieOptions, Request, Response } from 'express';

export const REFRESH_COOKIE_NAME = 'mdl_refresh';

export interface RefreshCookieSettings {
  secure: boolean;
  maxAgeMs: number;
}

/**
 * CI02: the refresh token travels only in this cookie. HttpOnly keeps it from scripts,
 * SameSite=Strict keeps other sites from sending it, and the path limits it to the auth routes.
 */
function cookieOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, secure, sameSite: 'strict', path: `${API_BASE_PATH}/auth` };
}

export function setRefreshCookie(
  res: Response,
  token: string,
  settings: RefreshCookieSettings,
): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...cookieOptions(settings.secure),
    maxAge: settings.maxAgeMs,
  });
}

export function clearRefreshCookie(res: Response, settings: RefreshCookieSettings): void {
  res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions(settings.secure));
}

export function readRefreshCookie(req: Request): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[
    REFRESH_COOKIE_NAME
  ];
  return typeof value === 'string' && value !== '' ? value : undefined;
}
