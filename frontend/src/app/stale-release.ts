/**
 * Recovering after a release (DEC-044). Pages are loaded as separate script files whose names change
 * with every release. A tab, or the installed app, opened before a release asks for the old names,
 * which no longer exist. The error screen then reloads: by that point the address is already the
 * page that was asked for, so the person lands on it, now in the new version.
 */
const KEY = 'matz:reloaded-for-release';
/** A second failure this soon is not a new release, so the error screen stays. */
const RETRY_WINDOW_MS = 30_000;

/** What Chrome, Edge, Firefox and Safari say when a page's script cannot be loaded. */
const SCRIPT_LOAD_ERRORS =
  /dynamically imported module|importing a module script failed|unable to preload/i;

export function isScriptLoadError(error: unknown): boolean {
  return error instanceof Error && SCRIPT_LOAD_ERRORS.test(error.message);
}

export function reloadForNewRelease({
  reload = () => window.location.reload(),
  now = Date.now(),
}: { reload?: () => void; now?: number } = {}): boolean {
  const last = Number(sessionStorage.getItem(KEY));
  if (last && now - last < RETRY_WINDOW_MS) return false;
  sessionStorage.setItem(KEY, String(now));
  reload();
  return true;
}
