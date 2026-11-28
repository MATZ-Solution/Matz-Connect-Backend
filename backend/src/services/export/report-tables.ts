import {
  ADMIN_ENTRY_TYPES,
  ENTRY_STATUS_LABELS,
  ENTRY_TYPES,
  ENTRY_TYPE_LABELS,
  EXPORT_KIND_LABELS,
  type EntryType,
  type ExportKind,
  type ReportsDto,
} from '@matz/shared';
import type { RawEntryRow } from '../reports.service.js';
import type { CellValue, ExportTable } from './spreadsheet.js';

/**
 * The hour columns of the Employee Hours Summary. The Admin's two types (DEC-031) get a column
 * only when some hours were logged against them, so existing files keep their layout.
 */
function hourTypes(reports: ReportsDto): EntryType[] {
  return ENTRY_TYPES.filter(
    (type) =>
      !ADMIN_ENTRY_TYPES.some((adminType) => adminType === type) ||
      reports.employeeHours.some((row) => row.hoursByType[type] > 0),
  );
}

/** How each Section 7 report and the raw entries look when downloaded (D19). */
export function reportTable(
  kind: Exclude<ExportKind, 'entries'>,
  reports: ReportsDto,
): ExportTable {
  const sheetName = EXPORT_KIND_LABELS[kind];
  switch (kind) {
    case 'employee-hours': {
      const types = hourTypes(reports);
      return {
        sheetName,
        columns: [
          { header: 'Employee', kind: 'text' },
          { header: 'Worked hours', kind: 'hours' },
          ...types.map((type) => ({
            header: ENTRY_TYPE_LABELS[type],
            kind: 'hours' as const,
          })),
          { header: 'Learning share (%)', kind: 'percent' },
        ],
        rows: reports.employeeHours.map((row) => [
          row.employee.name,
          row.workedHours,
          ...types.map((type) => row.hoursByType[type]),
          row.learningShare * 100,
        ]),
      };
    }
    case 'project-hours':
      return {
        sheetName,
        columns: [
          { header: 'Project', kind: 'text' },
          { header: 'Team', kind: 'text' },
          { header: 'Hours', kind: 'hours' },
          { header: 'Entries', kind: 'count' },
        ],
        rows: reports.projectHours.map((row) => [
          row.project.name,
          row.team.name,
          row.hours,
          row.entries,
        ]),
      };
    case 'employee-learning':
      return {
        sheetName,
        columns: [
          { header: 'Employee', kind: 'text' },
          { header: 'Learning hours', kind: 'hours' },
          { header: 'Sessions', kind: 'count' },
          { header: 'Completed skills', kind: 'count' },
          { header: 'Average hours per completed skill', kind: 'hours' },
        ],
        rows: reports.learning.map((row) => [
          row.employee.name,
          row.learningHours,
          row.sessions,
          row.completedSkills,
          row.averageHoursPerCompletedSkill,
        ]),
      };
    case 'skills':
      return {
        sheetName,
        columns: [
          { header: 'Skill', kind: 'text' },
          { header: 'Category', kind: 'text' },
          { header: 'Learning hours', kind: 'hours' },
          { header: 'Sessions', kind: 'count' },
          { header: 'Completions', kind: 'count' },
          { header: 'Average hours per completed skill', kind: 'hours' },
        ],
        rows: reports.skills.map((row) => [
          row.skill.name,
          row.category,
          row.learningHours,
          row.sessions,
          row.completions,
          row.averageHoursPerCompletedSkill,
        ]),
      };
  }
}

async function* rawEntryCells(rows: AsyncIterable<RawEntryRow>): AsyncGenerator<CellValue[]> {
  for await (const row of rows) {
    yield [
      row.date,
      row.employee,
      row.team,
      row.category || ENTRY_TYPE_LABELS[row.entryType],
      row.project,
      row.skill,
      row.description,
      row.startTime,
      row.endTime,
      row.hours,
      ENTRY_STATUS_LABELS[row.status],
      row.notes,
    ];
  }
}

/** ADM03: one row per entry, converted as the rows stream from the database. */
export function rawEntriesTable(rows: AsyncIterable<RawEntryRow>): ExportTable {
  return {
    sheetName: EXPORT_KIND_LABELS.entries,
    columns: [
      { header: 'Date', kind: 'text' },
      { header: 'Employee', kind: 'text' },
      { header: 'Team', kind: 'text' },
      { header: 'Type', kind: 'text' },
      { header: 'Project', kind: 'text' },
      { header: 'Skill', kind: 'text' },
      { header: 'Description', kind: 'text' },
      { header: 'Start', kind: 'text' },
      { header: 'End', kind: 'text' },
      { header: 'Hours', kind: 'hours' },
      { header: 'Status', kind: 'text' },
      { header: 'Notes', kind: 'text' },
    ],
    rows: rawEntryCells(rows),
  };
}
