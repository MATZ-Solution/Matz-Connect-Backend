import type { AuthSessionDto, CurrentUserDto } from '@matz/shared';

type Listener = (user: CurrentUserDto | null) => void;

/**
 * Holds the access token in memory only, never in browser storage (CI02), plus the signed-in
 * user. The refresh token lives in an HTTP-only cookie the app cannot read.
 */
class SessionStore {
  private accessToken: string | null = null;
  private user: CurrentUserDto | null = null;
  private readonly listeners = new Set<Listener>();

  getAccessToken(): string | null {
    return this.accessToken;
  }

  getUser(): CurrentUserDto | null {
    return this.user;
  }

  set(session: AuthSessionDto): void {
    this.accessToken = session.accessToken;
    this.user = session.user;
    this.emit();
  }

  /** Merges a change into the signed-in user, e.g. after the Admin changes their own email. */
  updateUser(patch: Partial<CurrentUserDto>): void {
    if (!this.user) return;
    this.user = { ...this.user, ...patch };
    this.emit();
  }

  clear(): void {
    const hadSession = this.accessToken !== null || this.user !== null;
    this.accessToken = null;
    this.user = null;
    if (hadSession) this.emit();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.user);
  }
}

export const sessionStore = new SessionStore();
