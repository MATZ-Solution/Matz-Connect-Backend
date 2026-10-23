import type { EntryInput } from '@matz/shared';
import { useEffect, useRef } from 'react';
import type { UseFormGetValues, UseFormSetValue } from 'react-hook-form';

/**
 * The next task usually starts when the day's last one ended, so start there. A start time the
 * person typed, or one carried over after saving (EMP10), is left alone.
 */
export function useStartTimePrefill({
  enabled,
  lastEnd,
  getValues,
  setValue,
}: {
  /** Off when editing an entry, which already has its own start time. */
  enabled: boolean;
  lastEnd: string | null;
  getValues: UseFormGetValues<EntryInput>;
  setValue: UseFormSetValue<EntryInput>;
}) {
  const prefilled = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const current = getValues('startTime');
    if (current !== '' && current !== prefilled.current) return;
    prefilled.current = lastEnd;
    setValue('startTime', lastEnd ?? '');
  }, [enabled, lastEnd, getValues, setValue]);
}
