import { zodResolver } from '@hookform/resolvers/zod';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  ENTRY_POLICY,
  ENTRY_STATUSES,
  ENTRY_STATUS_LABELS,
  ENTRY_TYPES,
  ENTRY_TYPE_LABELS,
  LEARNING_COMPLETED_HINT,
  PAGINATION,
  addDays,
  durationMinutes,
  entrySchema,
  friendlyErrorMap,
  isValidCalendarDate,
  isValidClockTime,
  minutesToHours,
  requiredReference,
  todayIn,
  toOptions,
  type EntityRef,
  type EntryData,
  type EntryInput,
  type EntryOptionsDto,
  type LogEntryDto,
  type SaveEntryResponse,
} from '@matz/shared';
import { useState } from 'react';
import { useForm, useWatch, type DefaultValues } from 'react-hook-form';
import { FormSelectField, FormTextField, type SelectOption } from '../../components/forms/fields';
import { applyServerErrors } from '../../components/forms/server-errors';
import { useCurrentUser } from '../../core/auth/AuthProvider';
import { formatHours } from '../../core/format/format';
import {
  OWN_ENTRIES,
  useEntries,
  useEntryOptions,
  useSaveEntry,
  type EditableEntryScope,
} from './entries.api';

const TYPE_OPTIONS = toOptions(ENTRY_TYPES, ENTRY_TYPE_LABELS);
const STATUS_OPTIONS = toOptions(ENTRY_STATUSES, ENTRY_STATUS_LABELS);
const FIELDS = [
  'date',
  'entryType',
  'projectId',
  'skillId',
  'description',
  'startTime',
  'endTime',
  'status',
  'notes',
] as const;

function blankEntry(date: string, startTime = ''): DefaultValues<EntryInput> {
  return {
    date,
    entryType: undefined,
    projectId: null,
    skillId: null,
    description: '',
    startTime,
    endTime: '',
    status: undefined,
    notes: '',
  };
}

function fromEntry(entry: LogEntryDto): EntryInput {
  return {
    date: entry.date,
    entryType: entry.entryType,
    projectId: entry.project?.id ?? null,
    skillId: entry.skill?.id ?? null,
    description: entry.description,
    startTime: entry.startTime,
    endTime: entry.endTime,
    status: entry.status,
    notes: entry.notes ?? '',
  };
}

/**
 * Projects grouped by team, own team first (D18). When editing, the entry's current project stays
 * selectable even if it has closed since (D14 only restricts new choices).
 */
function projectChoices(options: EntryOptionsDto | undefined, entry?: LogEntryDto): SelectOption[] {
  const choices: SelectOption[] = (options?.projects ?? []).map((project) => ({
    value: project.id,
    label: project.name,
    group: project.ownTeam ? `${project.team.name} (your team)` : project.team.name,
  }));
  if (entry?.project && !choices.some((choice) => choice.value === entry.project?.id)) {
    choices.unshift({
      value: entry.project.id,
      label: `${entry.project.name} (closed)`,
      group: 'Current',
    });
  }
  return choices;
}

function skillChoices(options: EntryOptionsDto | undefined, entry?: LogEntryDto): SelectOption[] {
  const choices: SelectOption[] = (options?.skills ?? []).map((skill) => ({
    value: skill.id,
    label: skill.name,
    group: skill.category,
  }));
  if (entry?.skill && !choices.some((choice) => choice.value === entry.skill?.id)) {
    choices.unshift({
      value: entry.skill.id,
      label: `${entry.skill.name} (inactive)`,
      group: 'Current',
    });
  }
  return choices;
}

export interface EntryFormProps {
  /** Present when editing an entry; absent for New Log Entry. */
  entry?: LogEntryDto;
  timeZone: string;
  /**
   * Whose entry an Admin is correcting (ADM12). Absent for the caller's own entries. A correction
   * may use any past date: the 7-day window applies to owners only (D10).
   */
  owner?: EntityRef;
  submitLabel: string;
  onSaved: (result: SaveEntryResponse) => void;
  onCancel?: () => void;
}

/**
 * New Log Entry, entry editing and Admin corrections (EMP06–EMP12, EMP15, EMP17, ADM12). The
 * browser checks are for convenience; the server repeats every rule and computes the hours
 * itself (UI03, DR03).
 */
export function EntryForm({
  entry,
  timeZone,
  owner,
  submitLabel,
  onSaved,
  onCancel,
}: EntryFormProps) {
  const user = useCurrentUser();
  const options = useEntryOptions();
  const scope: EditableEntryScope = owner
    ? { kind: 'employee', employeeId: owner.id }
    : OWN_ENTRIES;
  const save = useSaveEntry(scope, entry?.id);
  const [formError, setFormError] = useState<string | null>(null);
  const today = todayIn(timeZone);
  const earliest = owner ? undefined : addDays(today, -ENTRY_POLICY.maxDaysBack);

  const {
    control,
    handleSubmit,
    setError,
    reset,
    formState: { isSubmitting },
  } = useForm<EntryInput, unknown, EntryData>({
    resolver: zodResolver(entrySchema, { error: friendlyErrorMap }),
    defaultValues: entry ? fromEntry(entry) : blankEntry(today),
  });

  const [date, entryType, startTime, endTime] = useWatch({
    control,
    name: ['date', 'entryType', 'startTime', 'endTime'],
  });
  const needs = entryType ? requiredReference(entryType) : null;
  const minutes =
    isValidClockTime(startTime) && isValidClockTime(endTime) && endTime > startTime
      ? durationMinutes(startTime, endTime)
      : null;

  // D03 preview: the day's other entries plus this one. The server gives the final word.
  const dayEntries = useEntries(
    scope,
    { from: date, to: date, pageSize: PAGINATION.maxPageSize },
    { enabled: isValidCalendarDate(date) },
  );
  const otherMinutes = (dayEntries.data?.data ?? [])
    .filter((other) => other.id !== entry?.id)
    .reduce((total, other) => total + other.minutes, 0);
  const projectedHours = minutesToHours(otherMinutes + (minutes ?? 0));
  const overDailyLimit = minutes !== null && projectedHours > ENTRY_POLICY.dailyHoursWarning;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await save.mutateAsync(values);
      onSaved(result);
      // EMP10: clear the form for the next task; it usually starts when this one ended.
      if (!entry) reset(blankEntry(values.date, values.endTime));
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <Stack component="form" onSubmit={(event) => void onSubmit(event)} noValidate spacing={2.5}>
      {formError && <Alert severity="error">{formError}</Alert>}

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
        <FormTextField
          control={control}
          name="date"
          label="Date"
          type="date"
          helperText={
            owner
              ? 'Corrections can use any past date.'
              : `Today or up to ${ENTRY_POLICY.maxDaysBack} days back`
          }
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: earliest, max: today } }}
        />
        <TextField
          label="Employee"
          value={owner?.name ?? user.name}
          disabled
          fullWidth
          helperText={
            owner
              ? 'The change is recorded in the audit log.'
              : 'Entries are always logged for you.'
          }
        />
      </Box>

      <FormSelectField
        control={control}
        name="entryType"
        label="Entry type"
        options={TYPE_OPTIONS}
      />
      {needs === 'project' && (
        <FormSelectField
          control={control}
          name="projectId"
          label="Project"
          options={projectChoices(options.data, entry)}
          helperText={
            options.isError
              ? 'Projects could not be loaded. Refresh the page to try again.'
              : 'Projects of your own team are listed first.'
          }
        />
      )}
      {needs === 'skill' && (
        <FormSelectField
          control={control}
          name="skillId"
          label="Skill"
          options={skillChoices(options.data, entry)}
          helperText={
            options.isError
              ? 'Skills could not be loaded. Refresh the page to try again.'
              : undefined
          }
        />
      )}

      <FormTextField
        control={control}
        name="description"
        label="Description"
        multiline
        minRows={2}
      />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
        <FormTextField
          control={control}
          name="startTime"
          label="Start time"
          type="time"
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
        />
        <FormTextField
          control={control}
          name="endTime"
          label="End time"
          type="time"
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
        />
      </Box>
      <Typography role="status" aria-live="polite" sx={{ fontWeight: 600 }}>
        {minutes === null
          ? 'Hours are calculated from the start and end time.'
          : `${formatHours(minutesToHours(minutes))} hours`}
      </Typography>
      {overDailyLimit && (
        <Alert severity="warning">
          This brings {owner ? 'their' : 'your'} total for the day to {formatHours(projectedHours)}{' '}
          hours, more than {ENTRY_POLICY.dailyHoursWarning}. You can still save it.
        </Alert>
      )}

      <FormSelectField
        control={control}
        name="status"
        label="Status"
        options={STATUS_OPTIONS}
        helperText={entryType === 'learning' ? LEARNING_COMPLETED_HINT : undefined}
      />
      <FormTextField
        control={control}
        name="notes"
        label="Notes (optional)"
        multiline
        minRows={2}
      />

      <Stack direction="row" spacing={1.5} sx={{ justifyContent: 'flex-end' }}>
        {onCancel && (
          <Button onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="contained" size="large" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </Stack>
    </Stack>
  );
}
