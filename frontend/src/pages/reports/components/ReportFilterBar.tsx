import Stack from '@mui/material/Stack';
import { todayIn, type DateRangeDto } from '@matz/shared';
import { useState } from 'react';
import { DateFilter, DateRangeFilter } from '../../../components/data/ListToolbar';
import { ChoiceGroup, type Choice } from '../../../components/forms/ChoiceField';
import { useAppSettings } from '../../../hooks/useAppSettings';
import { TeamFilter } from '../../team/TeamFilter';
import {
  DEFAULT_PERIOD,
  PERIODS,
  PERIOD_LABELS,
  periodOf,
  periodRange,
  type Period,
} from '../report-periods';
import type { ReportFilters } from '../../../api/hooks/reports.api';

type FilterChanges = { [Key in keyof ReportFilters]?: string };

const CUSTOM = 'custom';
const DATE = 'date';
const PERIOD_CHOICES: readonly Choice[] = [...PERIODS, DATE, CUSTOM].map((value) => ({
  value,
  label: PERIOD_LABELS[value as Period | typeof DATE | typeof CUSTOM],
}));

const isPeriod = (choice: string): choice is Period =>
  (PERIODS as readonly string[]).includes(choice);

/**
 * The filters above everything they scope: the period (default this month, Section 7) as choices
 * that are all in view, including Today and one picked date, the exact dates only when a custom
 * range is wanted, and, where the view allows it, the team (ADM01, D20).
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
  const hasRange = Boolean(filters.from ?? filters.to);
  // Until the company timezone is known, a range in the address cannot be matched to a period.
  const period = today ? periodOf(filters, today) : hasRange ? CUSTOM : DEFAULT_PERIOD;
  // Each stays open while its dates are edited, even if they happen to spell out a period.
  const [customChosen, setCustomChosen] = useState(false);
  const [dateChosen, setDateChosen] = useState(false);
  const showDates = customChosen || period === CUSTOM;
  const showDate = !showDates && (dateChosen || period === DATE);
  const from = filters.from ?? range?.from ?? '';
  const to = filters.to ?? range?.to ?? '';

  const choosePeriod = (choice: string) => {
    if (!today) return;
    if (choice === DATE) {
      setCustomChosen(false);
      setDateChosen(true);
      // One day starts on today's date, so the figures change at once; the field then moves it.
      if (period !== DATE) onChange({ from: today, to: today });
      return;
    }
    if (!isPeriod(choice)) {
      setDateChosen(false);
      setCustomChosen(true);
      return;
    }
    setCustomChosen(false);
    setDateChosen(false);
    // The default period is left out of the URL, so the API applies it.
    onChange(choice === DEFAULT_PERIOD ? { from: '', to: '' } : periodRange(choice, today));
  };

  return (
    <Stack
      role="group"
      aria-label="Filters"
      direction="row"
      sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 3 }}
    >
      <ChoiceGroup
        label="Period"
        hideLabel
        name="period"
        choices={PERIOD_CHOICES}
        value={showDates ? CUSTOM : showDate ? DATE : period}
        onChange={choosePeriod}
        disabled={!today}
      />
      {showDate && (
        <DateFilter
          label="Date"
          value={from}
          max={today}
          onChange={(value) => value && onChange({ from: value, to: value })}
        />
      )}
      {showDates && (
        <>
          {/* Changing one end keeps the other where it is shown, not where a default would put it. */}
          <DateRangeFilter
            from={from}
            to={to}
            onFromChange={(value) => onChange({ from: value, to })}
            onToChange={(value) => onChange({ from, to: value })}
          />
        </>
      )}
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
