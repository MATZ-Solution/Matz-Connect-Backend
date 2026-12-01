import { PERMISSIONS } from '@matz/shared';
import { useCallback, useEffect, useState } from 'react';
import { fetchPushKey, forgetPhone, savePhone } from '../../api/hooks/phone-alerts.api';
import { useCurrentUser } from '../../context/AuthProvider';
import {
  currentPhoneSubscription,
  phoneAlertsAvailable,
  readPhoneAlertState,
  subscribeThisPhone,
  unsubscribeThisPhone,
  type PhoneAlertState,
} from '../../utils/phone-alerts';
import { readSeenUpTo } from './bell-seen';

/** Only the Admin has phone alerts; the server enforces it too (DEC-081). */
function useMayHavePhoneAlerts(): boolean {
  return useCurrentUser().permissions.includes(PERMISSIONS.PHONE_ALERTS_MANAGE);
}

/**
 * Runs for everyone, once the app is open. An Admin's phone is kept registered, with how far they
 * have seen. A phone that still holds an Admin's alerts, and is now used by someone else, is
 * released, so one person's alerts never reach another's sign-in.
 */
export function usePhoneAlertsUpkeep(): void {
  const { id } = useCurrentUser();
  const mayHave = useMayHavePhoneAlerts();

  useEffect(() => {
    if (!phoneAlertsAvailable()) return;
    void (async () => {
      const subscription = await currentPhoneSubscription();
      if (!subscription) return;
      if (mayHave) {
        await savePhone(subscription, readSeenUpTo(id));
      } else {
        const { endpoint } = subscription;
        await forgetPhone(endpoint);
        await subscription.unsubscribe();
      }
    })().catch(() => undefined);
  }, [id, mayHave]);
}

export interface PhoneAlerts {
  state: PhoneAlertState;
  busy: boolean;
  turnOn: () => Promise<void>;
  turnOff: () => Promise<void>;
  /** The Admin has now seen the logs up to this moment. */
  reportSeen: (upTo: string) => void;
}

/** The "alert me on this phone" switch in the bell (DEC-081). */
export function usePhoneAlerts(): PhoneAlerts {
  const { id } = useCurrentUser();
  const mayHave = useMayHavePhoneAlerts();
  const [state, setState] = useState<PhoneAlertState>('unavailable');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!mayHave) return undefined;
    let current = true;
    void readPhoneAlertState()
      // Without the server's key a switch could not work, so it is not shown.
      .then(async (found) => (found === 'unavailable' ? found : fetchPushKey().then(() => found)))
      .catch((): PhoneAlertState => 'unavailable')
      .then((found) => {
        if (current) setState(found);
      });
    return () => {
      current = false;
    };
  }, [mayHave]);

  const turnOn = useCallback(async () => {
    setBusy(true);
    try {
      const subscription = await subscribeThisPhone(await fetchPushKey());
      if (subscription === 'blocked') {
        setState('blocked');
        return;
      }
      await savePhone(subscription, readSeenUpTo(id));
      setState('on');
    } catch {
      setState(await readPhoneAlertState());
    } finally {
      setBusy(false);
    }
  }, [id]);

  const turnOff = useCallback(async () => {
    setBusy(true);
    try {
      const endpoint = await unsubscribeThisPhone();
      if (endpoint) await forgetPhone(endpoint);
      setState('off');
    } catch {
      setState(await readPhoneAlertState());
    } finally {
      setBusy(false);
    }
  }, []);

  const reportSeen = useCallback(
    (upTo: string) => {
      if (state !== 'on') return;
      void currentPhoneSubscription()
        .then((subscription) => subscription && savePhone(subscription, upTo))
        .catch(() => undefined);
    },
    [state],
  );

  return { state, busy, turnOn, turnOff, reportSeen };
}
