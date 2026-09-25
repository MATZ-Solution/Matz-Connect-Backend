import type { AppSettingsDto, ItemResponse } from '@matz/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api/client';

/** Company-wide settings from the server, such as the timezone that defines "today" (D05). */
export function useAppSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await apiRequest<ItemResponse<AppSettingsDto>>('GET', '/settings')).data,
    staleTime: Infinity,
  });
}

/** The IANA timezone of this browser, used only until the company timezone has loaded. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
