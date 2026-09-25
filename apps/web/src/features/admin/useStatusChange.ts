import { useState } from 'react';
import { errorMessage } from '../../core/api/api-error';
import { useNotify } from '../../components/feedback/Notifier';

export interface PendingStatusChange<T> {
  item: T;
  status: string;
}

/**
 * Shared flow for deactivating or reactivating a roster item: deactivation asks for
 * confirmation first (UI05), and every outcome is reported (UI04).
 */
export function useStatusChange<T extends { id: string; name: string }>(options: {
  update: (id: string, status: string) => Promise<unknown>;
  successMessage: (item: T, status: string) => string;
}) {
  const notify = useNotify();
  const [pending, setPending] = useState<PendingStatusChange<T> | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  const apply = async (item: T, status: string) => {
    setIsWorking(true);
    try {
      await options.update(item.id, status);
      notify(options.successMessage(item, status));
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setIsWorking(false);
      setPending(null);
    }
  };

  return {
    pending,
    isWorking,
    /** Ask before applying (deactivation). */
    request: (item: T, status: string) => setPending({ item, status }),
    /** Apply straight away (reactivation). */
    apply: (item: T, status: string) => void apply(item, status),
    confirm: () => {
      if (pending) void apply(pending.item, pending.status);
    },
    cancel: () => setPending(null),
  };
}
