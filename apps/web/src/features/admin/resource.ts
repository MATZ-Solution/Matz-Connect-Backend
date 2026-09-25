import type { ItemResponse, ListResponse } from '@matz/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, type QueryParams } from '../../core/api/client';

/**
 * Data access for an Admin roster resource (employees, teams, projects, skills), which all share
 * the same list / create / update endpoints. Lists stay on screen while the next page loads.
 */
export function createResource<
  TDto,
  TCreate,
  TUpdate,
  TCreateResponse = ItemResponse<TDto>,
>(options: {
  /** Query key and API path segment, e.g. "teams" for /api/v1/teams. */
  name: string;
  /** Other cached queries that a change here makes stale (e.g. team member counts). */
  alsoInvalidates?: readonly string[];
}) {
  const path = `/${options.name}`;
  const keys = {
    all: [options.name] as const,
    list: (query: QueryParams) => [options.name, 'list', query] as const,
  };

  function useInvalidate() {
    const queryClient = useQueryClient();
    return () =>
      Promise.all(
        [options.name, ...(options.alsoInvalidates ?? [])].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
  }

  return {
    keys,
    useList(query: QueryParams) {
      return useQuery({
        queryKey: keys.list(query),
        queryFn: () => apiRequest<ListResponse<TDto>>('GET', path, { query }),
        placeholderData: keepPreviousData,
      });
    },
    useCreate() {
      const invalidate = useInvalidate();
      return useMutation({
        mutationFn: (input: TCreate) => apiRequest<TCreateResponse>('POST', path, { body: input }),
        onSuccess: invalidate,
      });
    },
    useUpdate() {
      const invalidate = useInvalidate();
      return useMutation({
        mutationFn: async ({ id, changes }: { id: string; changes: TUpdate }) =>
          (await apiRequest<ItemResponse<TDto>>('PATCH', `${path}/${id}`, { body: changes })).data,
        onSuccess: invalidate,
      });
    },
    useInvalidate,
  };
}
