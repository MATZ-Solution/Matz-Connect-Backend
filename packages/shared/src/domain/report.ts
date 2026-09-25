/** Section 7: the four summary reports. */
export const REPORT_KINDS = [
  'employee-hours',
  'project-hours',
  'employee-learning',
  'skills',
] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** D19, ADM03: every report can be exported, and so can the raw entries. */
export const EXPORT_KINDS = [...REPORT_KINDS, 'entries'] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

export const EXPORT_KIND_LABELS: Readonly<Record<ExportKind, string>> = {
  'employee-hours': 'Employee hours summary',
  'project-hours': 'Project hours summary',
  'employee-learning': 'Employee learning summary',
  skills: 'Skill summary',
  entries: 'Raw log entries',
};

export const EXPORT_FORMATS = ['csv', 'xlsx'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const EXPORT_FORMAT_LABELS: Readonly<Record<ExportFormat, string>> = {
  csv: 'CSV (.csv)',
  xlsx: 'Excel (.xlsx)',
};
