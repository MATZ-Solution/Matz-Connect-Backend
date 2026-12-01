/**
 * The browser's "this site can be installed" announcement (DEC-037).
 *
 * Chrome and Edge announce it once, as the page loads, which is usually before anyone has signed
 * in and before the Get the app button exists. So the page starts listening right away
 * (`startInstallPromptCapture`, called from main.tsx) and keeps the announcement until the button
 * needs it. Listening only once the button appeared would miss it, and the button could then
 * never open the browser's own install popup.
 */

/** The browser's install prompt (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallOutcome = 'accepted' | 'dismissed';

export interface InstallPromptState {
  /** The saved announcement, until it has been used. */
  readonly offer: BeforeInstallPromptEvent | null;
  /** What the person chose the last time the browser's popup was shown. */
  readonly outcome: InstallOutcome | null;
  /** The app was installed from this browser. */
  readonly installed: boolean;
}

/** How this browser got the app. Remembered, so the button stays away on later visits (DEC-075). */
export type AppCopy = 'installed' | 'downloaded';
const COPY_KEY = 'matz.app';
/** For a browser that keeps nothing: remembered until the page is closed. */
let unsaved: AppCopy | null = null;

export function getAppCopy(): AppCopy | null {
  try {
    const saved = localStorage.getItem(COPY_KEY);
    return saved === 'installed' || saved === 'downloaded' ? saved : null;
  } catch {
    return unsaved;
  }
}

function saveAppCopy(copy: AppCopy | null): void {
  unsaved = copy;
  try {
    if (copy) localStorage.setItem(COPY_KEY, copy);
    else localStorage.removeItem(COPY_KEY);
  } catch {
    // Storage is blocked or full: `unsaved` holds it for this visit.
  }
  listeners.forEach((listener) => listener());
}

/** A downloaded file stays downloaded; installing as well does not change that. */
const markInstalled = () => {
  if (getAppCopy() !== 'downloaded') saveAppCopy('installed');
};

export const markDownloaded = () => saveAppCopy('downloaded');

const EMPTY: InstallPromptState = { offer: null, outcome: null, installed: false };

let state: InstallPromptState = EMPTY;
let started = false;
const listeners = new Set<() => void>();

function update(next: Partial<InstallPromptState>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

/** Starts listening. Safe to call more than once. */
export function startInstallPromptCapture(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep it for our button, instead of the browser's small automatic banner.
    event.preventDefault();
    // The browser only offers an app it does not have, so an installed one was removed since.
    if (getAppCopy() === 'installed') saveAppCopy(null);
    update({ offer: event as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => {
    markInstalled();
    update({ offer: null, installed: true });
  });
}

export function subscribeToInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getInstallPromptState = (): InstallPromptState => state;

/** Opens the browser's own install popup. A saved announcement can be used once. */
export async function showInstallPrompt(): Promise<void> {
  const { offer } = state;
  if (!offer) return;
  update({ offer: null });
  await offer.prompt();
  const { outcome } = await offer.userChoice;
  if (outcome === 'accepted') markInstalled();
  update({ outcome, installed: state.installed || outcome === 'accepted' });
}

/** For tests: forgets everything that was saved. */
export function resetInstallPrompt(): void {
  state = EMPTY;
  unsaved = null;
  listeners.forEach((listener) => listener());
}
