import type { AuthContext } from '../utils/auth-context.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by the authenticate guard on non-public routes. */
      auth?: AuthContext;
    }
  }
}

export {};
