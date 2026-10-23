import type { RequestHandler } from 'express';
import { Errors } from '../utils/errors.js';
import type { AuthService } from '../services/auth.service.js';

/** Reads the access token from the Authorization header (CI02) and attaches the caller to the request. */
export function createAuthenticate(auth: AuthService): RequestHandler {
  return async (req, _res, next) => {
    const header = req.get('authorization');
    const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
    if (!token) throw Errors.unauthenticated();
    req.auth = await auth.authenticate(token);
    next();
  };
}
