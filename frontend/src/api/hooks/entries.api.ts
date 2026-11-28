import type {
  ChangePasswordInput,
  EntryFiltersDto,
  EntryInput,
  CreateEntryCategoryInput,
  CreateOwnSkillInput,
  EntityRef,
  EntryOptionsDto,
  ItemResponse,
  ListResponse,
  LogEntryDto,
  SaveEntryResponse,
  SkillOptionDto,
} from '@matz/shared';
import { PAGINATION } from '@matz/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, type QueryParams } from '../client';

const ENTRIES_KEY = 'entries';
/** Cached data that any entry change makes stale: dashboards, reports and the audit log. */
const DEPENDENT_KEYS = ['reports', 'audit-log'] as const;

/**
 * Whose entries a screen works with. The API path it maps to decides which Section 8 scope the
 * server applies: the caller's own entries, a member of the caller's team (read-only, TL04), or
 * any employee's entries for an Admin (ADM04, ADM12).
 */
export type EntryScope =
  | { kind: 'own' }
  | { kind: 'team-member'; memberId: string; teamId?: string }
  | { kind: 'employee'; employeeId: string };

/** Scopes whose entries can be changed: one's own, and any employee's by an Admin. */
export type EditableEntryScope = Exclude<EntryScope, { kind: 'team-member' }>;

export const OWN_ENTRIES: EditableEntryScope = { kind: 'own' };

function entriesPath(scope: EntryScope): string {
  switch (scope.kind) {
    case 'own':
      return '/me/entries';
    case 'team-member':
      return `/team/members/${scope.memberId}/entries`;
    case 'employee':
      return `/employees/${scope.employeeId}/entries`;
  }
}

function scopeQuery(scope: EntryScope): QueryParams {
  return scope.kind === 'team-member' ? { teamId: scope.teamId } : {};
}

/** Entries in a scope, newest first unless `sort` says otherwise (EMP05, EMP13, TL04, ADM04). */
export function useEntries(
  scope: EntryScope,
  query: QueryParams,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [ENTRIES_KEY, scope, 'list', query],
    queryFn: () =>
      apiRequest<ListResponse<LogEntryDto>>('GET', entriesPath(scope), {
        query: { ...scopeQuery(scope), ...query },
      }),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** The caller's own entries from one date to another, on one page: a day's or a week's. */
export function useOwnEntriesBetween(from: string | undefined, to: string | undefined) {
  return useEntries(
    OWN_ENTRIES,
    { from, to, sort: 'date', pageSize: PAGINATION.maxPageSize },
    { enabled: from !== undefined && to !== undefined },
  );
}

/** Projects and skills found in the caller's own entries, for My History filters (EMP14). */
export function useEntryFilters() {
  return useQuery({
    queryKey: [ENTRIES_KEY, OWN_ENTRIES, 'filters'],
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

/** DEC-032: adds a skill of the caller's own while logging, and refreshes the skill choices. */
export function useCreateOwnSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateOwnSkillInput) =>
      (await apiRequest<ItemResponse<SkillOptionDto>>('POST', '/me/skills', { body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entry-options'] }),
  });
}

/** DEC-040: the Admin saves a category of their own, and the choices refresh. */
export function useCreateEntryCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateEntryCategoryInput) =>
      (await apiRequest<ItemResponse<EntityRef>>('POST', '/entry-categories', { body: input }))
        .data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entry-options'] }),
  });
}

/** DEC-040: removes a category from new entries; past entries keep it. */
export function useRemoveEntryCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<undefined>('DELETE', `/entry-categories/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entry-options'] }),
  });
}

function useInvalidateEntries() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [ENTRIES_KEY, ...DEPENDENT_KEYS].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}

/** Logs a new entry of one's own, or replaces an existing entry in the scope (EMP15, ADM12). */
export function useSaveEntry(scope: EditableEntryScope, entryId?: string) {
  const invalidate = useInvalidateEntries();
  const path = entriesPath(scope);
  return useMutation({
    mutationFn: (entry: EntryInput) =>
      entryId
        ? apiRequest<SaveEntryResponse>('PUT', `${path}/${entryId}`, { body: entry })
        : apiRequest<SaveEntryResponse>('POST', path, { body: entry }),
    onSuccess: invalidate,
  });
}

export function useDeleteEntry(scope: EditableEntryScope) {
  const invalidate = useInvalidateEntries();
  const path = entriesPath(scope);
  return useMutation({
    mutationFn: (entryId: string) => apiRequest<void>('DELETE', `${path}/${entryId}`),
    onSuccess: invalidate,
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      apiRequest<void>('POST', '/me/password', { body: input }),
  });
}
