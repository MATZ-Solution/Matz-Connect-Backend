import type { DashboardDto, ExportFormat, ExportKind, ItemResponse } from '@matz/shared';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { apiDownload, apiRequest } from '../../core/api/client';
import { saveFile } from '../../core/files/save-file';

/** Report filters as sent to the API; an empty range means this month (Section 7). */
export interface ReportFilters {
  from?: string;
  to?: string;
  teamId?: string;
}

/** The Company Dashboard (ADM01) or one team's dashboard (TL01, TL02, D20). */
export type DashboardKind = 'company' | 'team';

const REPORTS_KEY = 'reports';

export function useDashboard(
  kind: DashboardKind,
  filters: ReportFilters,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [REPORTS_KEY, kind, filters],
    queryFn: async () =>
      (
        await apiRequest<ItemResponse<DashboardDto>>('GET', `/reports/${kind}-dashboard`, {
          query: { ...filters },
        })
      ).data,
    // Refetching keeps the current figures on screen instead of flashing a skeleton.
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** Downloads a report or the raw entries as CSV or Excel, scoped by the server (D19). */
export function useExportReport() {
  return useMutation({
    mutationFn: async (request: {
      kind: ExportKind;
      format: ExportFormat;
      filters: ReportFilters;
    }) => {
      const file = await apiDownload(`/reports/${request.kind}/export`, {
        ...request.filters,
        format: request.format,
      });
      saveFile(file);
    },
  });
}
