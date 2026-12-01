import { useSyncExternalStore } from 'react';
import {
  getAppCopy,
  getInstallPromptState,
  markDownloaded,
  showInstallPrompt,
  startInstallPromptCapture,
  subscribeToInstallPrompt,
  type InstallOutcome,
} from './installPrompt';

export type { InstallOutcome };
export type Platform = 'ios' | 'android' | 'other';

/** Where the app can be installed from on this device (DEC-033, DEC-035). */
export interface InstallApp {
  /** Already running as the installed app, so there is nothing left to offer. */
  standalone: boolean;
  /** The browser offered an install popup that has not been used yet. */
  canPrompt: boolean;
  /** What the person chose the last time the browser's popup was shown. */
  outcome: InstallOutcome | null;
  /** The app was installed from this browser. */
  installed: boolean;
  /** This browser has installed or downloaded it, now or on an earlier visit (DEC-075). */
  obtained: boolean;
  /** Called when the Android file is downloaded. */
  downloaded: () => void;
  platform: Platform;
  /** Opens the browser's own install popup (the one from the address bar's install icon). */
  install: () => Promise<void>;
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

function detectPlatform(): Platform {
  const agent = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(agent)) return 'ios';
  if (/android/i.test(agent)) return 'android';
  return 'other';
}

/**
 * The install state for the "Get the app" button. The browser's announcement is captured from the
 * moment the page loads (see installPrompt.ts), so the button can open the browser's install
 * popup even though it appears only after sign-in.
 */
export function useInstallApp(): InstallApp {
  startInstallPromptCapture();
  const state = useSyncExternalStore(subscribeToInstallPrompt, getInstallPromptState);
  const copy = useSyncExternalStore(subscribeToInstallPrompt, getAppCopy);

  return {
    standalone: isStandalone(),
    canPrompt: state.offer !== null,
    outcome: state.outcome,
    installed: state.installed,
    obtained: copy !== null,
    downloaded: markDownloaded,
    platform: detectPlatform(),
    install: showInstallPrompt,
  };
}
