import {
  EMPLOYEE_STATUS_LABELS,
  ENTRY_STATUS_LABELS,
  ENTRY_TYPE_LABELS,
  ROLE_LABELS,
  type AccountLinkPurpose,
  type AuditRecordDto,
  type AuditTargetType,
} from '@matz/shared';
import { formatCalendarDate, formatHours } from '../../../utils/format/format';

export interface FieldChange {
  field: string;
  before: string;
  after: string;
}

const EMPTY = '—';

const LINK_LABELS: Readonly<Record<AccountLinkPurpose, string>> = {
  invite: 'Invitation',
  reset: 'Password reset',
};

type Formatter = (value: unknown, target: AuditTargetType) => string;

const text: Formatter = (value) =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : JSON.stringify(value);

const labelled =
  (labels: Readonly<Record<string, string>>): Formatter =>
  (value) =>
    labels[String(value)] ?? text(value, 'entry');

/**
 * How each recorded field reads on the Audit Log page, in display order. Fields not listed (for
 * example team ids, shown by their name instead) are left out.
 */
const FIELDS: readonly { key: string; label: string; format: Formatter }[] = [
  { key: 'role', label: 'Role', format: labelled(ROLE_LABELS) },
  { key: 'teamName', label: 'Team', format: text },
  { key: 'purpose', label: 'Link sent', format: labelled(LINK_LABELS) },
  { key: 'date', label: 'Date', format: (value) => formatCalendarDate(String(value)) },
  { key: 'entryType', label: 'Type', format: labelled(ENTRY_TYPE_LABELS) },
  { key: 'project', label: 'Project', format: text },
  { key: 'skill', label: 'Skill', format: text },
  { key: 'withTeam', label: 'Team talked with', format: text },
  { key: 'category', label: 'Category', format: text },
  { key: 'description', label: 'Description', format: text },
  { key: 'startTime', label: 'Start', format: text },
  { key: 'endTime', label: 'End', format: text },
  { key: 'hours', label: 'Hours', format: (value) => formatHours(Number(value)) },
  {
    key: 'status',
    label: 'Status',
    // An employee's account status and an entry's work status share the field name.
    format: (value, target) =>
      labelled(target === 'employee' ? EMPLOYEE_STATUS_LABELS : ENTRY_STATUS_LABELS)(value, target),
  },
  { key: 'notes', label: 'Notes', format: text },
];

/** D11: what an audited change did, field by field, with the values before and after. */
export function describeChanges(record: AuditRecordDto): FieldChange[] {
  const before = record.before ?? {};
  const after = record.after ?? {};
  const show = (value: unknown, format: Formatter) =>
    value === null || value === undefined || value === ''
      ? EMPTY
      : format(value, record.target.type);

  return FIELDS.filter(({ key }) => key in before || key in after).map(
    ({ key, label, format }) => ({
      field: label,
      before: show(before[key], format),
      after: show(after[key], format),
    }),
  );
}
