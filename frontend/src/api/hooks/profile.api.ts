import type { ItemResponse, PersonalDetailsDto, ProfileDto } from '@matz/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../client';
import type { ReportFilters } from './reports.api';

/** Whose overview to load, which decides the route and so who the server allows to ask (Section 2). */
export type ProfileSubject =
  { kind: 'me' } | { kind: 'team-member'; id: string } | { kind: 'employee'; id: string };

function pathOf(subject: ProfileSubject): string {
  switch (subject.kind) {
    case 'me':
      return '/me/profile';
    case 'team-member':
      return `/team/members/${subject.id}/profile`;
    case 'employee':
      return `/employees/${subject.id}/profile`;
  }
}

/** A person's work and learning over a period. An empty range means this month (Section 7). */
export function useProfile(subject: ProfileSubject, filters: ReportFilters) {
  return useQuery({
    queryKey: ['profile', subject, filters],
    queryFn: async () =>
      (
        await apiRequest<ItemResponse<ProfileDto>>('GET', pathOf(subject), {
          query: { ...filters },
        })
      ).data,
    // Changing the period keeps the current figures on screen instead of flashing a skeleton.
    placeholderData: keepPreviousData,
  });
}

/** DEC-086: the signed-in person's own ID and personal details, to read. */
export function useMyDetails() {
  return useQuery({
    queryKey: ['me', 'details'],
    queryFn: async () =>
      (await apiRequest<ItemResponse<PersonalDetailsDto>>('GET', '/me/details')).data,
  });
}
