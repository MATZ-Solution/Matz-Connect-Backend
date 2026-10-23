import { PAGINATION } from '@matz/shared';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

type ParamValue = string | number | undefined;

function positiveInt(text: string | null, fallback: number): number {
  const value = Number(text);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/**
 * Page, sort, search and filter state for a list screen, kept in the URL so that the back
 * button, refresh and shared links all show the same view (UI07).
 */
export function useListParams<const TFilter extends string>(
  filterKeys: readonly TFilter[],
  defaults: { sort: string },
) {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = positiveInt(searchParams.get('page'), 1);
  const pageSize = positiveInt(searchParams.get('pageSize'), PAGINATION.defaultPageSize);
  const sort = searchParams.get('sort') ?? defaults.sort;
  const q = searchParams.get('q') ?? '';

  // Pass filterKeys as a module-level constant so this recomputes only when the URL changes.
  const filters = useMemo(
    () =>
      Object.fromEntries(filterKeys.map((key) => [key, searchParams.get(key) ?? ''])) as Record<
        TFilter,
        string
      >,
    [filterKeys, searchParams],
  );

  const update = useCallback(
    (changes: Record<string, ParamValue>, resetPage = true) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value === undefined || value === '') next.delete(key);
            else next.set(key, String(value));
          }
          if (resetPage) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  /** The query to send to a list endpoint; empty filters are left out. */
  const query = useMemo(
    () => ({ page, pageSize, sort, q: q || undefined, ...filters }),
    [page, pageSize, sort, q, filters],
  );

  return {
    page,
    pageSize,
    sort,
    q,
    filters,
    query,
    setPage: (value: number) => update({ page: value === 1 ? undefined : value }, false),
    setPageSize: (value: number) => update({ pageSize: value }),
    setSort: (value: string) => update({ sort: value }),
    setSearch: (value: string) => update({ q: value }),
    setFilter: (key: TFilter, value: string) => update({ [key]: value }),
    /** Removes every filter at once, in one URL change. */
    clearFilters: () => update(Object.fromEntries(filterKeys.map((key) => [key, undefined]))),
  };
}
