import type {
  ChangePasswordInput,
  EntryFiltersDto,
  EntryInput,
  EntryOptionsDto,
  ItemResponse,
  ListResponse,
  LogEntryDto,
  SaveEntryResponse,
} from '@matz/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, type QueryParams } from '../../core/api/client';

const ENTRIES_KEY = 'my-entries';

/** The caller's own entries (EMP05, EMP13), newest first unless `sort` says otherwise. */
export function useMyEntries(query: QueryParams, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [ENTRIES_KEY, 'list', query],
    queryFn: () => apiRequest<ListResponse<LogEntryDto>>('GET', '/me/entries', { query }),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** Projects and skills found in the caller's own entries, for My History filters (EMP14). */
export function useEntryFilters() {
  return useQuery({
    queryKey: [ENTRIES_KEY, 'filters'],
    queryFn: async () =>
      (await apiRequest<ItemResponse<EntryFiltersDto>>('GET', '/me/entries/filters')).data,
  });
}

/** Open projects and active skills, read live so roster changes show at once (Section 6). */
export function useEntryOptions() {
  return useQuery({
    queryKey: ['entry-options'],
    queryFn: async () =>
      (await apiRequest<ItemResponse<EntryOptionsDto>>('GET', '/me/entry-options')).data,
    staleTime: 0,
  });
}

function useInvalidateEntries() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: [ENTRIES_KEY] });
}

export function useSaveEntry(entryId?: string) {
  const invalidate = useInvalidateEntries();
  return useMutation({
    mutationFn: (entry: EntryInput) =>
      entryId
        ? apiRequest<SaveEntryResponse>('PUT', `/me/entries/${entryId}`, { body: entry })
        : apiRequest<SaveEntryResponse>('POST', '/me/entries', { body: entry }),
    onSuccess: invalidate,
  });
}

export function useDeleteEntry() {
  const invalidate = useInvalidateEntries();
  return useMutation({
    mutationFn: (entryId: string) => apiRequest<void>('DELETE', `/me/entries/${entryId}`),
    onSuccess: invalidate,
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      apiRequest<void>('POST', '/me/password', { body: input }),
  });
}
