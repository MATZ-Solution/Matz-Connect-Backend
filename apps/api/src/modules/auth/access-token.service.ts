import { SignJWT, errors as joseErrors, jwtVerify } from 'jose';
import { isValidObjectId } from 'mongoose';
import { AppError, Errors } from '../../core/errors.js';
import type { Clock } from '../../core/time/clock.js';

const ISSUER = 'matz-daily-log';
const AUDIENCE = 'matz-daily-log-web';

export interface AccessTokenClaims {
  employeeId: string;
  sessionId: string;
}

/**
 * Short-lived signed access tokens (D07: 15 minutes). They carry only who is signed in and which
 * session; role and status are re-read from the database on every request.
 */
export class AccessTokenService {
  private readonly key: Uint8Array;

  constructor(
    options: { secret: string; ttlMs: number },
    private readonly clock: Clock,
  ) {
    this.key = new TextEncoder().encode(options.secret);
    this.ttlSeconds = Math.floor(options.ttlMs / 1000);
  }

  readonly ttlSeconds: number;

  sign(claims: AccessTokenClaims): Promise<string> {
    const issuedAt = Math.floor(this.clock.now().getTime() / 1000);
    return new SignJWT({ sid: claims.sessionId })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.employeeId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + this.ttlSeconds)
      .sign(this.key);
  }

  async verify(token: string): Promise<AccessTokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: ['HS256'],
        issuer: ISSUER,
        audience: AUDIENCE,
        currentDate: this.clock.now(),
      });
      if (!isValidObjectId(payload.sub) || !isValidObjectId(payload.sid)) {
        throw Errors.unauthenticated();
      }
      return { employeeId: String(payload.sub), sessionId: String(payload.sid) };
    } catch (error) {
      if (error instanceof joseErrors.JWTExpired) throw Errors.tokenExpired();
      if (error instanceof AppError) throw error;
      throw Errors.unauthenticated();
    }
  }
}
