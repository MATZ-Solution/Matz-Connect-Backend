import { zodResolver } from '@hookform/resolvers/zod';
import AddRounded from '@mui/icons-material/AddRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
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
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch, type DefaultValues } from 'react-hook-form';
import { primaryTint } from '../../app/theme';
import { FormChoiceField, type Choice } from '../../components/forms/ChoiceField';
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
import { QUICK_DURATIONS, durationLabel, endAfter, latestEndTime } from './entry-times';
import { ENTRY_TYPE_ICONS } from './entry-type-icons';

const TYPE_CHOICES: Choice[] = ENTRY_TYPES.map((type) => {
  const Icon = ENTRY_TYPE_ICONS[type];
  return { value: type, label: ENTRY_TYPE_LABELS[type], icon: <Icon fontSize="small" /> };
});
const STATUS_CHOICES: Choice[] = toOptions(ENTRY_STATUSES, ENTRY_STATUS_LABELS);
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
  /** Keeps the save button in view on phones, for a full-page form. */
  stickyActions?: boolean;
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
  stickyActions = false,
}: EntryFormProps) {
  const user = useCurrentUser();
  const options = useEntryOptions();
  const scope: EditableEntryScope = owner
    ? { kind: 'employee', employeeId: owner.id }
    : OWN_ENTRIES;
  const save = useSaveEntry(scope, entry?.id);
  const [formError, setFormError] = useState<string | null>(null);
  const [notesOpen, setNotesOpen] = useState(Boolean(entry?.notes));
  const today = todayIn(timeZone);
  const earliest = owner ? undefined : addDays(today, -ENTRY_POLICY.maxDaysBack);

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    reset,
    formState: { isSubmitting, isSubmitted, errors },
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

  // The next task usually starts when the day's last one ended, so start there. A start time the
  // person typed, or one carried over after saving (EMP10), is left alone.
  const lastEnd = latestEndTime(dayEntries.data?.data ?? [], entry?.id);
  const prefilledStart = useRef<string | null>(null);
  useEffect(() => {
    if (entry) return;
    const current = getValues('startTime');
    if (current !== '' && current !== prefilledStart.current) return;
    prefilledStart.current = lastEnd;
    setValue('startTime', lastEnd ?? '');
  }, [entry, lastEnd, getValues, setValue]);

  const setEndAfter = (duration: number) => {
    const end = endAfter(startTime, duration);
    if (end) setValue('endTime', end, { shouldDirty: true, shouldValidate: isSubmitted });
  };
  const quickDurations = QUICK_DURATIONS.filter(
    (duration) => endAfter(startTime, duration) !== null,
  );
  const showNotes = notesOpen || Boolean(errors.notes);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await save.mutateAsync(values);
      onSaved(result);
      // EMP10: clear the form for the next task; it usually starts when this one ended.
      if (!entry) {
        reset(blankEntry(values.date, values.endTime));
        setNotesOpen(false);
      }
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <Stack component="form" onSubmit={(event) => void onSubmit(event)} noValidate spacing={3}>
      {formError && <Alert severity="error">{formError}</Alert>}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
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

      <FormChoiceField
        control={control}
        name="entryType"
        label="Entry type"
        variant="tiles"
        choices={TYPE_CHOICES}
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
        minRows={1}
        maxRows={5}
      />

      <Box>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr 1fr', sm: '180px 180px' },
          }}
        >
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
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.5 }}>
          {quickDurations.map((duration) => (
            <Chip
              key={duration}
              label={`+${durationLabel(duration)}`}
              aria-label={`End ${durationLabel(duration)} after the start`}
              variant="outlined"
              onClick={() => setEndAfter(duration)}
            />
          ))}
          <Typography
            role="status"
            aria-live="polite"
            sx={[
              { ml: { sm: 'auto' } },
              minutes === null
                ? { color: 'text.secondary', fontSize: '0.875rem' }
                : {
                    px: 1.5,
                    py: 0.5,
                    borderRadius: 999,
                    fontWeight: 700,
                    color: 'primary.main',
                    bgcolor: primaryTint(0.1),
                    fontVariantNumeric: 'tabular-nums',
                  },
            ]}
          >
            {minutes === null
              ? 'Hours are calculated from the start and end time.'
              : `${formatHours(minutesToHours(minutes))} hours`}
          </Typography>
        </Box>
      </Box>
      {overDailyLimit && (
        <Alert severity="warning">
          This brings {owner ? 'their' : 'your'} total for the day to {formatHours(projectedHours)}{' '}
          hours, more than {ENTRY_POLICY.dailyHoursWarning}. You can still save it.
        </Alert>
      )}

      <FormChoiceField
        control={control}
        name="status"
        label="Status"
        choices={STATUS_CHOICES}
        helperText={entryType === 'learning' ? LEARNING_COMPLETED_HINT : undefined}
      />

      {showNotes ? (
        <FormTextField
          control={control}
          name="notes"
          label="Notes (optional)"
          multiline
          minRows={2}
        />
      ) : (
        <Box>
          <Button startIcon={<AddRounded />} onClick={() => setNotesOpen(true)}>
            Add notes
          </Button>
        </Box>
      )}

      <Stack
        direction="row"
        spacing={1.5}
        sx={[
          { justifyContent: 'flex-end' },
          stickyActions && {
            position: { xs: 'sticky', sm: 'static' },
            bottom: 0,
            zIndex: 2,
            mx: { xs: -2, sm: 0 },
            px: { xs: 2, sm: 0 },
            py: { xs: 1.5, sm: 0 },
            bgcolor: 'background.paper',
            borderTop: { xs: 1, sm: 0 },
            borderColor: 'divider',
          },
        ]}
      >
        {onCancel && (
          <Button onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          variant="contained"
          size="large"
          loading={isSubmitting}
          sx={{ flex: { xs: stickyActions ? 1 : 'none', sm: 'none' } }}
        >
          {submitLabel}
        </Button>
      </Stack>
    </Stack>
  );
}
