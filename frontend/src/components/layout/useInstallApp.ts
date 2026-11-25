import { useCallback, useEffect, useState } from 'react';

/** The browser's install prompt, which Chrome and Edge hand to the page (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallOutcome = 'accepted' | 'dismissed';
export type Platform = 'ios' | 'android' | 'other';

/** Where the app can be installed from on this device (DEC-033, DEC-035). */
export interface InstallApp {
  /** Already running as the installed app, so there is nothing left to offer. */
  standalone: boolean;
  /** The browser offered an install prompt that has not been used yet. */
  canPrompt: boolean;
  /** What the person chose the last time the browser's prompt was shown. */
  outcome: InstallOutcome | null;
  /** The app was installed from this browser during this visit. */
  installed: boolean;
  platform: Platform;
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
 * Tracks the browser's install prompt for the "Get the app" button. The prompt can be used once;
 * the button itself stays, so the person can always reach the other ways to get the app.
 */
export function useInstallApp(): InstallApp {
  const [offer, setOffer] = useState<BeforeInstallPromptEvent | null>(null);
  const [outcome, setOutcome] = useState<InstallOutcome | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      // Keep the prompt for the button instead of letting the browser show its own.
      event.preventDefault();
      setOffer(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setOffer(null);
      setInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!offer) return;
    await offer.prompt();
    // A prompt can be used once; the browser hands over a new one if the person returns later.
    setOffer(null);
    setOutcome((await offer.userChoice).outcome);
  }, [offer]);

  return {
    standalone: isStandalone(),
    canPrompt: offer !== null,
    outcome,
    installed: installed || outcome === 'accepted',
    platform: detectPlatform(),
    install,
  };
}
