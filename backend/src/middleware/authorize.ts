import { hasPermission, type Permission } from '@matz/shared';
import type { RequestHandler } from 'express';
import { Errors } from '../utils/errors.js';

/** Refuses callers whose role lacks the permission (Section 8: checked on the server, not only in the UI). */
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth || !hasPermission(req.auth.role, permission)) throw Errors.forbidden();
    next();
  };
}
