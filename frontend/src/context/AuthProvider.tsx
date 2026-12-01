import type {
  AuthSessionDto,
  CurrentUserDto,
  ItemResponse,
  LoginInput,
  Permission,
} from '@matz/shared';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, refreshSession } from '../api/client';
import { dropPhoneAlertsBeforeSignOut } from '../api/hooks/phone-alerts.api';
import { sessionStore } from '../api/session-store';
import { rememberAccount } from './remembered-account';

export type AuthStatus = 'checking' | 'signedIn' | 'signedOut';

export interface AuthContextValue {
  status: AuthStatus;
  user: CurrentUserDto | null;
  signIn: (credentials: LoginInput) => Promise<void>;
  signOut: () => Promise<void>;
  /** For showing or hiding UI only; the server checks every request itself (Section 8). */
  can: (permission: Permission) => boolean;
  /** Reflects a change to the signed-in user's own record, e.g. a changed email, without a
   * full sign-in; the server call that made the change has already succeeded. */
  updateUser: (patch: Partial<CurrentUserDto>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(() => sessionStore.getUser());
  const [checked, setChecked] = useState(false);

  useEffect(() => sessionStore.subscribe(setUser), []);

  // Restore the session from the refresh cookie when the app opens.
  useEffect(() => {
    let active = true;
    void refreshSession().finally(() => {
      if (active) setChecked(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (credentials: LoginInput) => {
    const { data } = await apiRequest<ItemResponse<AuthSessionDto>>('POST', '/auth/login', {
      body: credentials,
      auth: false,
    });
    sessionStore.set(data);
    // So the next sign-in on this browser can skip retyping the email (EMP01).
    rememberAccount({ name: data.user.name, email: data.user.email });
  }, []);

  const signOut = useCallback(async () => {
    try {
      // While still signed in: this phone stops taking the Admin's alerts (DEC-081).
      await dropPhoneAlertsBeforeSignOut();
      await apiRequest<void>('POST', '/auth/logout', { auth: false });
    } finally {
      sessionStore.clear();
      queryClient.clear();
    }
  }, [queryClient]);

  const can = useCallback(
    (permission: Permission) => user?.permissions.includes(permission) ?? false,
    [user],
  );

  const updateUser = useCallback((patch: Partial<CurrentUserDto>) => {
    sessionStore.updateUser(patch);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: user ? 'signedIn' : checked ? 'signedOut' : 'checking',
      user,
      signIn,
      signOut,
      can,
      updateUser,
    }),
    [user, checked, signIn, signOut, can, updateUser],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/** The signed-in user, for components rendered only behind <RequireAuth>. */
export function useCurrentUser(): CurrentUserDto {
  const { user } = useAuth();
  if (!user) throw new Error('useCurrentUser needs a signed-in user');
  return user;
}
