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
    update({ offer: event as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => update({ offer: null, installed: true }));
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
  update({ outcome, installed: state.installed || outcome === 'accepted' });
}

/** For tests: forgets everything that was saved. */
export function resetInstallPrompt(): void {
  state = EMPTY;
  listeners.forEach((listener) => listener());
}
