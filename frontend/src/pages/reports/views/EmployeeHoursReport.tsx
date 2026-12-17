import Typography from '@mui/material/Typography';
import {
  ENTRY_TYPES,
  ENTRY_TYPE_LABELS,
  isWorkedTime,
  type EmployeeHoursRow,
  type EntryType,
} from '@matz/shared';
import { formatHours, formatLeaveDays, formatPercent } from '../../../utils/format/format';
import { typesWithHours } from '../entry-type-columns';
import { useEntryTypeColour } from '../chart-colours';
import { HorizontalBarChart } from '../components/HorizontalBarChart';
import { ReportCard } from '../components/ReportCard';
import { LocalDataTable, type LocalColumn } from '../../../components/data/LocalDataTable';
import type { ReportFilters } from '../../../api/hooks/reports.api';

const WORKED_TYPES = ENTRY_TYPES.filter(isWorkedTime);
/** D17: worked categories first, then Leave/Off, which is shown but not counted as worked. */
const NOT_WORKED_TYPES = ENTRY_TYPES.filter((type) => !isWorkedTime(type));

const columnsFor = (workedTypes: readonly EntryType[]): LocalColumn<EmployeeHoursRow>[] => [
  {
    id: 'employee',
    header: 'Employee',
    sortValue: (row) => row.employee.name,
    render: (row) => <Typography sx={{ fontWeight: 600 }}>{row.employee.name}</Typography>,
  },
  {
    id: 'worked',
    header: 'Worked hours',
    align: 'right',
    sortValue: (row) => row.workedHours,
    render: (row) => (
      <Typography sx={{ fontWeight: 600 }}>{formatHours(row.workedHours)}</Typography>
    ),
  },
  ...[...workedTypes, ...NOT_WORKED_TYPES].map((type): LocalColumn<EmployeeHoursRow> => ({
    id: type,
    header: isWorkedTime(type)
      ? ENTRY_TYPE_LABELS[type]
      : `${ENTRY_TYPE_LABELS[type]} (not worked)`,
    align: 'right',
    hideBelow: 'md',
    sortValue: (row) => row.hoursByType[type],
    render: (row) =>
      type === 'leave_off'
        ? formatLeaveDays(row.hoursByType[type])
        : formatHours(row.hoursByType[type]),
  })),
  {
    id: 'learningShare',
    header: 'Learning share',
    align: 'right',
    // Shown on wide screens only, so the table fits beside the menu; the Learning tab has it too.
    hideBelow: 'xl',
    sortValue: (row) => row.learningShare,
    render: (row) => formatPercent(row.learningShare),
  },
];

/** Employee Hours Summary (Section 7, TL01, ADM02, D17). */
export function EmployeeHoursReport({
  rows,
  filters,
  scope,
}: {
  rows: readonly EmployeeHoursRow[];
  filters: ReportFilters;
  /** Whose hours these are, for the chart's name, e.g. "MERN Stack" or "the company". */
  scope: string;
}) {
  const colour = useEntryTypeColour();
  const workedTypes = typesWithHours(WORKED_TYPES, rows);
  return (
    <ReportCard
      title="Hours per member"
      tableOpen={rows.length < 2}
      description="Worked hours by type. Leave/Off is shown separately and not counted as worked."
      exportKind="employee-hours"
      filters={filters}
      chart={
        <HorizontalBarChart
          title={`Worked hours per member of ${scope}, by entry type`}
          formatValue={formatHours}
          series={workedTypes.map((type) => ({
            key: type,
            label: ENTRY_TYPE_LABELS[type],
            colour: colour(type),
          }))}
          data={rows.map((row) => ({
            id: row.employee.id,
            label: row.employee.name,
            values: row.hoursByType,
          }))}
        />
      }
    >
      <LocalDataTable
        caption="Hours per member"
        columns={columnsFor(workedTypes)}
        rows={rows}
        getRowId={(row) => row.employee.id}
        emptyMessage="No hours were logged in this period."
        defaultSort="employee"
      />
    </ReportCard>
  );
}
