import Typography from '@mui/material/Typography';
import type { EmployeeLearningRow, SkillSummaryRow } from '@matz/shared';
import { formatHours } from '../../../utils/format/format';
import { useEntryTypeColour } from '../chart-colours';
import { HorizontalBarChart } from '../components/HorizontalBarChart';
import { ReportCard } from '../components/ReportCard';
import { LocalDataTable, type LocalColumn } from '../../../components/data/LocalDataTable';
import type { ReportFilters } from '../../../api/hooks/reports.api';

/** How the efficiency figure is worked out (Section 7, D02), shown where it is used. */
const EFFICIENCY_NOTE =
  'A skill counts as completed at its first entry marked Completed. Average hours per completed ' +
  'skill adds up everything logged on it until then.';

const averageText = (hours: number | null) => (hours === null ? '—' : formatHours(hours));
/** Rows with no completed skill sort below every average. */
const averageSort = (hours: number | null) => hours ?? -1;

const LEARNING_COLUMNS: LocalColumn<EmployeeLearningRow>[] = [
  {
    id: 'employee',
    header: 'Employee',
    sortValue: (row) => row.employee.name,
    render: (row) => <Typography sx={{ fontWeight: 600 }}>{row.employee.name}</Typography>,
  },
  {
    id: 'learningHours',
    header: 'Learning hours',
    align: 'right',
    sortValue: (row) => row.learningHours,
    render: (row) => formatHours(row.learningHours),
  },
  {
    id: 'sessions',
    header: 'Sessions',
    align: 'right',
    hideBelow: 'sm',
    sortValue: (row) => row.sessions,
    render: (row) => row.sessions,
  },
  {
    id: 'completedSkills',
    header: 'Completed skills',
    align: 'right',
    hideBelow: 'sm',
    sortValue: (row) => row.completedSkills,
    render: (row) => row.completedSkills,
  },
  {
    id: 'average',
    header: 'Avg hours per completed skill',
    align: 'right',
    sortValue: (row) => averageSort(row.averageHoursPerCompletedSkill),
    render: (row) => averageText(row.averageHoursPerCompletedSkill),
  },
];

const SKILL_COLUMNS: LocalColumn<SkillSummaryRow>[] = [
  {
    id: 'skill',
    header: 'Skill',
    sortValue: (row) => row.skill.name,
    render: (row) => <Typography sx={{ fontWeight: 600 }}>{row.skill.name}</Typography>,
  },
  {
    id: 'category',
    header: 'Category',
    hideBelow: 'sm',
    sortValue: (row) => row.category,
    render: (row) => row.category,
  },
  {
    id: 'learningHours',
    header: 'Learning hours',
    align: 'right',
    sortValue: (row) => row.learningHours,
    render: (row) => formatHours(row.learningHours),
  },
  {
    id: 'sessions',
    header: 'Sessions',
    align: 'right',
    hideBelow: 'md',
    sortValue: (row) => row.sessions,
    render: (row) => row.sessions,
  },
  {
    id: 'completions',
    header: 'Completions',
    align: 'right',
    hideBelow: 'sm',
    sortValue: (row) => row.completions,
    render: (row) => row.completions,
  },
  {
    id: 'average',
    header: 'Avg hours per completed skill',
    align: 'right',
    sortValue: (row) => averageSort(row.averageHoursPerCompletedSkill),
    render: (row) => averageText(row.averageHoursPerCompletedSkill),
  },
];

interface ReportProps<T> {
  rows: readonly T[];
  filters: ReportFilters;
  scope: string;
}

/** Employee Learning Summary (Section 7, TL02, ADM02). */
export function EmployeeLearningReport({ rows, filters, scope }: ReportProps<EmployeeLearningRow>) {
  const colour = useEntryTypeColour();
  return (
    <ReportCard
      title="Learning per member"
      tableOpen={rows.length < 2}
      description={`Learning hours and how long each completed skill took. ${EFFICIENCY_NOTE}`}
      exportKind="employee-learning"
      filters={filters}
      chart={
        <HorizontalBarChart
          title={`Learning hours per member of ${scope}`}
          formatValue={formatHours}
          series={[{ key: 'hours', label: 'Learning hours', colour: colour('learning') }]}
          data={rows.map((row) => ({
            id: row.employee.id,
            label: row.employee.name,
            values: { hours: row.learningHours },
          }))}
        />
      }
    >
      <LocalDataTable
        caption="Learning per member"
        columns={LEARNING_COLUMNS}
        rows={rows}
        getRowId={(row) => row.employee.id}
        emptyMessage="No learning was logged in this period."
        defaultSort="employee"
      />
    </ReportCard>
  );
}

/** Skill Summary (Section 7, ADM02): which skills take longest to learn. */
export function SkillReport({ rows, filters, scope }: ReportProps<SkillSummaryRow>) {
  const colour = useEntryTypeColour();
  return (
    <ReportCard
      title="Skills"
      tableOpen={rows.length < 2}
      description={`Which skills take longest to learn. ${EFFICIENCY_NOTE}`}
      exportKind="skills"
      filters={filters}
      chart={
        <HorizontalBarChart
          title={`Average hours per completed skill across ${scope}`}
          formatValue={formatHours}
          series={[
            { key: 'average', label: 'Avg hours per completed skill', colour: colour('learning') },
          ]}
          data={rows.map((row) => ({
            id: row.skill.id,
            label: row.skill.name,
            values: { average: row.averageHoursPerCompletedSkill ?? 0 },
          }))}
        />
      }
    >
      <LocalDataTable
        caption="Skills"
        columns={SKILL_COLUMNS}
        rows={rows}
        getRowId={(row) => row.skill.id}
        emptyMessage="No learning was logged in this period."
        defaultSort="skill"
      />
    </ReportCard>
  );
}
