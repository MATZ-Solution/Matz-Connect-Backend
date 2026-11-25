import { useCallback, useEffect, useState } from 'react';

/** The browser's install prompt, which Chrome and Edge hand to the page (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

/**
 * How this device can install the app (DEC-033):
 *   - "prompt": Chrome, Edge or Android offered an install prompt; one tap installs it.
 *   - "ios": Safari on an iPhone or iPad has no prompt, so the person is shown the steps.
 *   - null: already installed, or the browser cannot install it. Nothing is shown.
 */
export type InstallKind = 'prompt' | 'ios' | null;

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export function useInstallApp(): { kind: InstallKind; install: () => Promise<void> } {
  const [offer, setOffer] = useState<BeforeInstallPromptEvent | null>(null);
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
    // A prompt can be used once; a new one arrives if the person dismissed it and returns later.
    setOffer(null);
  }, [offer]);

  let kind: InstallKind = null;
  if (!installed && !isStandalone()) {
    if (offer) kind = 'prompt';
    else if (isIos()) kind = 'ios';
  }
  return { kind, install };
}
