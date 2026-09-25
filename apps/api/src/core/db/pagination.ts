import type { PageMeta } from '@matz/shared';

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

export interface PageRequest {
  page: number;
  pageSize: number;
}

/** Locale-aware ordering, so "apple" sorts before "Banana". */
export const LIST_COLLATION = { locale: 'en' } as const;

/** Turns a validated sort parameter ("name" or "-name") into a stable MongoDB sort. */
export function toSort(sort: string | undefined, fallback: string): Record<string, 1 | -1> {
  const value = sort ?? fallback;
  const descending = value.startsWith('-');
  const field = descending ? value.slice(1) : value;
  // _id breaks ties so that rows never move between pages.
  return { [field]: descending ? -1 : 1, _id: 1 };
}

/** Runs the count and the page query together and assembles the page (UI07). */
export async function paginate<T>(
  request: PageRequest,
  queries: { count: () => Promise<number>; fetch: (skip: number, limit: number) => Promise<T[]> },
): Promise<Page<T>> {
  const skip = (request.page - 1) * request.pageSize;
  const [totalItems, items] = await Promise.all([
    queries.count(),
    queries.fetch(skip, request.pageSize),
  ]);
  return {
    items,
    meta: {
      page: request.page,
      pageSize: request.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / request.pageSize),
    },
  };
}

export function mapPage<T, U>(page: Page<T>, map: (item: T) => U): Page<U> {
  return { items: page.items.map(map), meta: page.meta };
}
