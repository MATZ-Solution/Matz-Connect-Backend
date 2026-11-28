import type { ItemResponse, NewEntriesDto, NewEntryNoticeDto } from '@matz/shared';
import { useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { apiRequest } from '../client';

/** How often to ask. Browsers slow this down for a tab that is out of sight. */
const ASK_EVERY_MS = 20_000;
/** A save can land a little after the moment it is stamped, so each ask reaches back a bit. */
const OVERLAP_MS = 10_000;

/**
 * Asks, while the app is open, what has newly been logged, and hands each entry over once
 * (DEC-069). The first ask only marks the starting point, so opening the app brings no backlog.
 */
export function useNewEntryFeed(onArrive: (entries: NewEntryNoticeDto[]) => void): void {
  const after = useRef<string | null>(null);
  const seen = useRef(new Set<string>());

  useQuery({
    queryKey: ['notifications', 'new-entries'],
    queryFn: async () => {
      const { data } = await apiRequest<ItemResponse<NewEntriesDto>>(
        'GET',
        '/notifications/new-entries',
        { query: { after: after.current } },
      );
      after.current = new Date(
        Date.parse(data.checkedAt) - (after.current ? OVERLAP_MS : 0),
      ).toISOString();
      const fresh = data.entries.filter((entry) => !seen.current.has(entry.id));
      for (const entry of fresh) seen.current.add(entry.id);
      if (fresh.length > 0) onArrive(fresh);
      return data.checkedAt;
    },
    refetchInterval: ASK_EVERY_MS,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: false,
    // A missed ask is not worth an error on screen: the next one covers it.
    retry: false,
    gcTime: 0,
  });
}
