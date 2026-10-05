import {
  CURRENT_EMPLOYEE_STATUSES,
  isCurrentEmployee,
  type AuthSessionDto,
  type ChangePasswordData,
  type CurrentUserDto,
  type LoginData,
  type SetPasswordData,
} from '@matz/shared';
import type { Types } from 'mongoose';
import type { Logger } from 'pino';
import type { AuthContext } from '../../core/auth-context.js';
import type { BackgroundRunner } from '../../core/background.js';
import { withTransaction } from '../../core/db/transaction.js';
import { Errors } from '../../core/errors.js';
import type { PasswordHasher } from '../../core/security/password-hasher.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { toCurrentUserDto, type PopulatedTeam } from '../employees/employee.presenter.js';
import type { AccessTokenService } from './access-token.service.js';
import type { AccountLinkService } from './account-link.service.js';
import type { LoginThrottle } from './login-throttle.js';
import type { SessionService } from './session.service.js';

export interface SignInResult {
  session: AuthSessionDto;
  /** New refresh token for the cookie, or null when the current cookie should be kept. */
  refreshToken: string | null;
}

export interface AuthServiceDependencies {
  passwordHasher: PasswordHasher;
  accessTokens: AccessTokenService;
  sessions: SessionService;
  loginThrottle: LoginThrottle;
  accountLinks: AccountLinkService;
  /** Where the "forgot password" email is sent from, so the reply need not wait for it. */
  background: BackgroundRunner;
  logger: Logger;
}

/** Sign-in, sessions and password links (EMP01, EMP02, EMP16; D06–D08). */
export class AuthService {
  constructor(private readonly deps: AuthServiceDependencies) {}

  async login(credentials: LoginData, userAgent: string | undefined): Promise<SignInResult> {
    const { loginThrottle, passwordHasher, sessions, logger } = this.deps;
    await loginThrottle.assertNotLocked(credentials.email);

    const employee = await EmployeeModel.findOne({ email: credentials.email })
      .select('+passwordHash status')
      .lean();
    const passwordMatches = await passwordHasher.verify(
      credentials.password,
      employee?.passwordHash,
    );

    // One answer for every failure, so a caller cannot tell which part was wrong (D08).
    if (!employee || !passwordMatches || !isCurrentEmployee(employee.status)) {
      await loginThrottle.recordFailure(credentials.email);
      logger.warn({ email: credentials.email }, 'Sign-in refused');
      throw Errors.invalidCredentials();
    }

    await loginThrottle.reset(credentials.email);
    const { sessionId, refreshToken } = await sessions.start(employee._id, userAgent);
    return { session: await this.buildSession(employee._id, sessionId), refreshToken };
  }

  async refresh(refreshToken: string | undefined): Promise<SignInResult> {
    if (!refreshToken) throw Errors.unauthenticated();
    const rotated = await this.deps.sessions.rotate(refreshToken);
    if (!(await this.findCurrentEmployee(rotated.employeeId))) throw Errors.unauthenticated();
    return {
      session: await this.buildSession(rotated.employeeId, rotated.sessionId),
      refreshToken: rotated.refreshToken,
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.deps.sessions.end(refreshToken);
  }

  /** Resolves an access token to the caller, re-checking session, status and role every time (D07). */
  async authenticate(accessToken: string): Promise<AuthContext> {
    const claims = await this.deps.accessTokens.verify(accessToken);
    const [sessionActive, employee] = await Promise.all([
      this.deps.sessions.isActive(claims.sessionId, claims.employeeId),
      this.findCurrentEmployee(claims.employeeId),
    ]);
    if (!sessionActive || !employee) throw Errors.unauthenticated();
    return {
      employeeId: employee._id.toString(),
      sessionId: claims.sessionId,
      role: employee.role,
      teamId: employee.teamId?.toString() ?? null,
    };
  }

  async currentUser(employeeId: string | Types.ObjectId): Promise<CurrentUserDto> {
    const employee = await EmployeeModel.findById(employeeId)
      .populate<{ teamId: PopulatedTeam | null }>('teamId', 'name')
      .lean();
    if (!employee) throw Errors.unauthenticated();
    return toCurrentUserDto(employee);
  }

  /**
   * "Forgot password" (EMP02). Sends a link only to current employees, and returns the same way
   * either way. The email is handed to the background runner rather than awaited, so response
   * time does not reveal whether the address is registered.
   */
  async requestPasswordReset(email: string): Promise<void> {
    const employee = await EmployeeModel.findOne({
      email,
      status: { $in: CURRENT_EMPLOYEE_STATUSES },
    }).lean();
    if (!employee) return;
    const token = await this.deps.accountLinks.issue(employee._id, 'reset');
    await this.deps.background(this.deps.accountLinks.deliver(employee, 'reset', token));
  }

  /** Sets a password from an invitation or reset link, then ends every existing session. */
  async setPassword({ token, password }: SetPasswordData): Promise<void> {
    const passwordHash = await this.deps.passwordHasher.hash(password);
    await withTransaction(async (session) => {
      const { employeeId } = await this.deps.accountLinks.consume(token, session);
      const updated = await EmployeeModel.updateOne(
        { _id: employeeId, status: { $in: CURRENT_EMPLOYEE_STATUSES } },
        { passwordHash },
        { session },
      );
      if (updated.matchedCount === 0) throw Errors.invalidLink();
      await this.deps.sessions.endAllFor(employeeId, session);
    });
  }

  /**
   * EMP04: changes the caller's password after checking the current one. Wrong current
   * passwords count toward the sign-in lockout (D08), so a hijacked session cannot be used to
   * guess it. Other devices are signed out; the one making the change stays signed in.
   */
  async changePassword(
    auth: AuthContext,
    { currentPassword, newPassword }: ChangePasswordData,
  ): Promise<void> {
    const { loginThrottle, passwordHasher, sessions } = this.deps;
    const employee = await EmployeeModel.findById(auth.employeeId)
      .select('+passwordHash email')
      .lean();
    if (!employee) throw Errors.unauthenticated();

    await loginThrottle.assertNotLocked(employee.email);
    if (!(await passwordHasher.verify(currentPassword, employee.passwordHash))) {
      await loginThrottle.recordFailure(employee.email);
      throw Errors.invalidField('currentPassword', 'Current password is incorrect');
    }
    await loginThrottle.reset(employee.email);

    const passwordHash = await passwordHasher.hash(newPassword);
    await withTransaction(async (session) => {
      await EmployeeModel.updateOne({ _id: employee._id }, { passwordHash }, { session });
      await sessions.endAllFor(employee._id, session, auth.sessionId);
    });
  }

  private async buildSession(
    employeeId: string | Types.ObjectId,
    sessionId: string,
  ): Promise<AuthSessionDto> {
    const user = await this.currentUser(employeeId);
    const accessToken = await this.deps.accessTokens.sign({ employeeId: user.id, sessionId });
    return { accessToken, expiresIn: this.deps.accessTokens.ttlSeconds, user };
  }

  private findCurrentEmployee(employeeId: string) {
    return EmployeeModel.findOne({ _id: employeeId, status: { $in: CURRENT_EMPLOYEE_STATUSES } })
      .select('role teamId')
      .lean();
  }
}
