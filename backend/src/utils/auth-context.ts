import type { Role } from '@matz/shared';

/** The signed-in caller, re-read from the database on every request (D07). */
export interface AuthContext {
  readonly employeeId: string;
  readonly sessionId: string;
  readonly role: Role;
  readonly teamId: string | null;
}
