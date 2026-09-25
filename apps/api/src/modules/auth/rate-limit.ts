import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { Errors } from '../../core/errors.js';

/**
 * Per-address limit on the sign-in and password-link routes, on top of the per-account lockout
 * (D08). The generous default suits an office where everyone shares one public address.
 * Counters are kept in memory, which suits the single app instance of Section 9.
 */
export function createAuthRateLimiter(options: { max: number; windowMs: number }): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(Errors.rateLimited(Math.ceil(options.windowMs / 1000)));
    },
  });
}
