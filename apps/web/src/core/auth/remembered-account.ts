export interface RememberedAccount {
  name: string;
  email: string;
}

const STORAGE_KEY = 'matz.rememberedAccount';

/**
 * Who last signed in on this browser: their name and email only, so the sign-in screen can
 * greet them and skip retyping the email (EMP01). Never a token or anything else that could
 * authenticate them by itself (CI02) — signing in still always needs the password. Kept in
 * `localStorage`, so it is private to this browser and outlives a sign-out.
 */
export function readRememberedAccount(): RememberedAccount | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isRememberedAccount(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function rememberAccount(account: RememberedAccount): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
  } catch {
    // Private browsing or storage turned off: the sign-in screen just stays plain next time.
  }
}

export function forgetRememberedAccount(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to do: storage that cannot be written has nothing stored in it either.
  }
}

function isRememberedAccount(value: unknown): value is RememberedAccount {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as RememberedAccount).name === 'string' &&
    typeof (value as RememberedAccount).email === 'string'
  );
}
