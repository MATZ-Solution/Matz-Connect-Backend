import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { todayIn, type DateRangeDto } from '@matz/shared';
import { DateFilter } from '../../../components/data/ListToolbar';
import { useAppSettings } from '../../../core/settings/useAppSettings';
import { TeamFilter } from '../../team/TeamFilter';
import {
  DEFAULT_PERIOD,
  PERIODS,
  PERIOD_LABELS,
  periodOf,
  periodRange,
  type Period,
} from '../report-periods';
import type { ReportFilters } from '../reports.api';

type FilterChanges = { [Key in keyof ReportFilters]?: string };

/**
 * One row of filters above everything they scope: the date range (default this month, Section 7)
 * and, where the view allows it, the team (ADM01, D20). The date fields show the range the
 * figures cover, including the default.
 */
export function ReportFilterBar({
  filters,
  onChange,
  range,
  team,
}: {
  filters: ReportFilters;
  onChange: (changes: FilterChanges) => void;
  /** The range the figures on screen cover, as resolved by the server. */
  range: DateRangeDto | undefined;
  /** Show the team filter; `required` when the view is of one team. */
  team?: { required: boolean };
}) {
  const settings = useAppSettings();
  const timeZone = settings.data?.companyTimezone;
  const today = timeZone ? todayIn(timeZone) : undefined;
  const period = today ? periodOf(filters, today) : DEFAULT_PERIOD;
  const from = filters.from ?? range?.from ?? '';
  const to = filters.to ?? range?.to ?? '';

  const choosePeriod = (choice: Period | 'custom') => {
    if (!today || choice === 'custom') return;
    // The default period is left out of the URL, so the API applies it.
    onChange(choice === DEFAULT_PERIOD ? { from: '', to: '' } : periodRange(choice, today));
  };

  return (
    <Stack
      role="group"
      aria-label="Filters"
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 2, mb: 3 }}
    >
      <TextField
        select
        size="small"
        label="Period"
        value={period}
        disabled={!today}
        onChange={(event) => choosePeriod(event.target.value as Period | 'custom')}
        sx={{ minWidth: { xs: '100%', sm: 160 } }}
      >
        {PERIODS.map((choice) => (
          <MenuItem key={choice} value={choice}>
            {PERIOD_LABELS[choice]}
          </MenuItem>
        ))}
        <MenuItem value="custom" disabled>
          {PERIOD_LABELS.custom}
        </MenuItem>
      </TextField>
      {/* Changing one end keeps the other where it is shown, not where a default would put it. */}
      <DateFilter label="From" value={from} onChange={(value) => onChange({ from: value, to })} />
      <DateFilter
        label="To"
        value={to}
        min={from || undefined}
        onChange={(value) => onChange({ from, to: value })}
      />
      {team && (
        <TeamFilter
          value={filters.teamId ?? ''}
          required={team.required}
          onChange={(teamId) => onChange({ teamId })}
        />
      )}
    </Stack>
  );
}
