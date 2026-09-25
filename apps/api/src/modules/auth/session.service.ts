import { isValidObjectId, type ClientSession, type Types } from 'mongoose';
import type { Logger } from 'pino';
import { Errors } from '../../core/errors.js';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashesMatch,
} from '../../core/security/opaque-token.js';
import type { Clock } from '../../core/time/clock.js';
import { SessionModel } from './session.model.js';

export interface IssuedRefreshToken {
  sessionId: string;
  refreshToken: string;
}

export interface RotatedSession {
  sessionId: string;
  employeeId: string;
  /** Null when another tab rotated the token moments ago; the browser already has the new one. */
  refreshToken: string | null;
}

/** Refresh tokens look like "<sessionId>.<secret>", so the session can be found by id. */
function composeRefreshToken(sessionId: string, secret: string): string {
  return `${sessionId}.${secret}`;
}

function parseRefreshToken(token: string): { sessionId: string; secret: string } | null {
  const separator = token.indexOf('.');
  if (separator < 0) return null;
  const sessionId = token.slice(0, separator);
  const secret = token.slice(separator + 1);
  return isValidObjectId(sessionId) && secret.length >= 32 ? { sessionId, secret } : null;
}

/**
 * Server-side sessions with rotating refresh tokens (D07). Each refresh replaces the token.
 * Presenting an already-replaced token after a short grace period means it was copied, so
 * the whole session is revoked (refresh-token reuse detection).
 */
export class SessionService {
  constructor(
    private readonly options: { refreshTokenTtlMs: number; refreshReuseGraceMs: number },
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  async start(
    employeeId: Types.ObjectId,
    userAgent: string | undefined,
  ): Promise<IssuedRefreshToken> {
    const secret = generateOpaqueToken();
    const session = await SessionModel.create({
      employeeId,
      tokenHash: hashOpaqueToken(secret),
      expiresAt: this.newExpiry(),
      userAgent: userAgent?.slice(0, 200) ?? null,
    });
    return { sessionId: session.id, refreshToken: composeRefreshToken(session.id, secret) };
  }

  async rotate(refreshToken: string): Promise<RotatedSession> {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) throw Errors.unauthenticated();

    const now = this.clock.now();
    const presentedHash = hashOpaqueToken(parsed.secret);
    const nextSecret = generateOpaqueToken();

    // Atomic compare-and-swap: of two requests with the same token, only one can rotate it.
    const rotated = await SessionModel.findOneAndUpdate(
      { _id: parsed.sessionId, tokenHash: presentedHash, revokedAt: null, expiresAt: { $gt: now } },
      {
        tokenHash: hashOpaqueToken(nextSecret),
        previousTokenHash: presentedHash,
        rotatedAt: now,
        expiresAt: this.newExpiry(),
      },
    ).lean();
    if (rotated) {
      return {
        sessionId: parsed.sessionId,
        employeeId: rotated.employeeId.toString(),
        refreshToken: composeRefreshToken(parsed.sessionId, nextSecret),
      };
    }

    const session = await SessionModel.findById(parsed.sessionId).lean();
    if (!session || session.revokedAt || session.expiresAt <= now) throw Errors.unauthenticated();

    const isPreviousToken =
      session.previousTokenHash !== null && hashesMatch(session.previousTokenHash, presentedHash);
    if (!isPreviousToken) throw Errors.unauthenticated();

    const withinGrace =
      session.rotatedAt !== null &&
      now.getTime() - session.rotatedAt.getTime() <= this.options.refreshReuseGraceMs;
    if (withinGrace) {
      return {
        sessionId: parsed.sessionId,
        employeeId: session.employeeId.toString(),
        refreshToken: null,
      };
    }

    await SessionModel.updateOne({ _id: session._id, revokedAt: null }, { revokedAt: now });
    this.logger.warn(
      { sessionId: parsed.sessionId, userId: session.employeeId.toString() },
      'Replaced refresh token was reused; session revoked',
    );
    throw Errors.unauthenticated();
  }

  isActive(sessionId: string, employeeId: string): Promise<boolean> {
    return SessionModel.exists({
      _id: sessionId,
      employeeId,
      revokedAt: null,
      expiresAt: { $gt: this.clock.now() },
    }).then(Boolean);
  }

  /** Ends the session a refresh token belongs to (EMP16). */
  async end(refreshToken: string): Promise<void> {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) return;
    const hash = hashOpaqueToken(parsed.secret);
    await SessionModel.updateOne(
      {
        _id: parsed.sessionId,
        revokedAt: null,
        $or: [{ tokenHash: hash }, { previousTokenHash: hash }],
      },
      { revokedAt: this.clock.now() },
    );
  }

  /**
   * Ends every session of an employee, for deactivation and password changes. `exceptSessionId`
   * keeps the device that made the change signed in.
   */
  async endAllFor(
    employeeId: Types.ObjectId | string,
    session?: ClientSession,
    exceptSessionId?: string,
  ): Promise<void> {
    await SessionModel.updateMany(
      { employeeId, revokedAt: null, ...(exceptSessionId && { _id: { $ne: exceptSessionId } }) },
      { revokedAt: this.clock.now() },
      { session },
    );
  }

  private newExpiry(): Date {
    return new Date(this.clock.now().getTime() + this.options.refreshTokenTtlMs);
  }
}
