import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

/**
 * Filters kept in the URL, so refresh, the back button and shared links show the same view
 * (UI07). Empty values are left out of both the URL and `filters`, so the API applies its
 * defaults. Pass `keys` as a module-level constant.
 */
export function useUrlFilters<const TKey extends string>(keys: readonly TKey[]) {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => {
    const values: Partial<Record<TKey, string>> = {};
    for (const key of keys) {
      const value = searchParams.get(key);
      if (value) values[key] = value;
    }
    return values;
  }, [keys, searchParams]);

  const setFilters = useCallback(
    (changes: Partial<Record<TKey, string>>) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries<string | undefined>(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { filters, setFilters };
}
