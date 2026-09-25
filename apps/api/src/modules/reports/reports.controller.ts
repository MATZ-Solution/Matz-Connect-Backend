import type { ExportKind, ExportQuery, ReportQuery } from '@matz/shared';
import type { Response } from 'express';
import type { AuthContext } from '../../core/auth-context.js';
import { sendData } from '../../core/http/respond.js';
import { requireTeamScope, resolveTeamScope } from '../../core/team-scope.js';
import { rawEntriesTable, reportTable } from './export/report-tables.js';
import { CSV_CONTENT_TYPE, XLSX_CONTENT_TYPE, toCsv, toXlsx } from './export/spreadsheet.js';
import type { ReportsService } from './reports.service.js';

export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** ADM01: the whole company, or one team when the Admin filters by it. */
  async companyDashboard(query: ReportQuery, res: Response): Promise<void> {
    const range = this.reports.resolveRange(query);
    sendData(res, await this.reports.dashboard({ teamId: query.teamId ?? null, range }));
  }

  /** TL01, TL02: the Team Lead's own team; Admins choose a team (D20). */
  async teamDashboard(auth: AuthContext, query: ReportQuery, res: Response): Promise<void> {
    const teamId = requireTeamScope(auth, query.teamId);
    const range = this.reports.resolveRange(query);
    sendData(res, await this.reports.dashboard({ teamId, range }));
  }

  /** TL05, ADM03, D19: a report or the raw entries, limited to what the caller may see. */
  async export(
    auth: AuthContext,
    kind: ExportKind,
    query: ExportQuery,
    res: Response,
  ): Promise<void> {
    const teamId = resolveTeamScope(auth, query.teamId);
    const scope = { teamId, range: this.reports.resolveRange(query) };
    const table =
      kind === 'entries'
        ? rawEntriesTable(await this.reports.rawEntries(scope))
        : reportTable(kind, await this.reports.reports(scope));

    const file = query.format === 'csv' ? toCsv(table) : await toXlsx(table);
    res.attachment(`matz-${kind}-${scope.range.from}-to-${scope.range.to}.${query.format}`);
    res.setHeader('Content-Type', query.format === 'csv' ? CSV_CONTENT_TYPE : XLSX_CONTENT_TYPE);
    res.send(file);
  }
}
