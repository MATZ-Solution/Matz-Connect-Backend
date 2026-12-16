import { zodResolver } from '@hookform/resolvers/zod';
import AddRounded from '@mui/icons-material/AddRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  ADMIN_ENTRY_TYPES,
  ENTRY_POLICY,
  LEAVE_POLICY,
  ENTRY_STATUSES,
  ENTRY_STATUS_LABELS,
  ENTRY_TYPE_LABELS,
  LEARNING_COMPLETED_HINT,
  durationMinutes,
  entrySchema,
  entryTypesFor,
  friendlyErrorMap,
  isValidClockTime,
  requiredReference,
  todayIn,
  toOptions,
  usesStatus,
  type EntityRef,
  type EntryData,
  type EntryInput,
  type EntryOptionsDto,
  type LogEntryDto,
  type Role,
  type SaveEntryResponse,
} from '@matz/shared';
import { useState } from 'react';
import {
  useController,
  useForm,
  useWatch,
  type Control,
  type DefaultValues,
} from 'react-hook-form';
import { FormChoiceField, type Choice } from '../../components/forms/ChoiceField';
import { FormSelectField, FormTextField, type SelectOption } from '../../components/forms/fields';
import { applyServerErrors } from '../../components/forms/server-errors';
import { useCurrentUser } from '../../context/AuthProvider';
import { formatCalendarDate, formatHours } from '../../utils/format/format';
import {
  OWN_ENTRIES,
  useEntryOptions,
  useSaveEntry,
  type EditableEntryScope,
} from '../../api/hooks/entries.api';
import { AddSkillField } from './AddSkillField';
import { AdminEntryTypeField } from './AdminEntryTypeField';
import { EntryFormActions } from './EntryFormActions';
import { ENTRY_TYPE_ICONS } from './entry-type-icons';
import { TimeRangeFields } from './TimeRangeFields';
import { useDayProjection } from './useDayProjection';
import { useStartTimePrefill } from './useStartTimePrefill';

/** DEC-031: the Admin chooses between two types; everyone else between the six. */
function typeChoices(role: Role): Choice[] {
  return entryTypesFor(role).map((type) => {
    const Icon = ENTRY_TYPE_ICONS[type];
    return { value: type, label: ENTRY_TYPE_LABELS[type], icon: <Icon fontSize="small" /> };
  });
}
const STATUS_CHOICES: Choice[] = toOptions(ENTRY_STATUSES, ENTRY_STATUS_LABELS);
const FIELDS = [
  'date',
  'entryType',
  'projectId',
  'skillId',
  'withTeamId',
  'categoryId',
  'description',
  'startTime',
  'endTime',
  'days',
  'status',
  'notes',
] as const;

/** DEC-083: Leave/Off is chosen in whole days, never typed as hours. */
const LEAVE_DAY_CHOICES: SelectOption[] = Array.from(
  { length: LEAVE_POLICY.maxDays },
  (_, index) => {
    const days = index + 1;
    return { value: String(days), label: days === 1 ? '1 day' : `${days} days` };
  },
);

function blankEntry(date: string, startTime = ''): DefaultValues<EntryInput> {
  return {
    date,
    entryType: undefined,
    projectId: null,
    skillId: null,
    withTeamId: null,
    categoryId: null,
    description: '',
    startTime,
    endTime: '',
    days: '',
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
    withTeamId: entry.withTeam?.id ?? null,
    categoryId: entry.category?.id ?? null,
    description: entry.description,
    startTime: entry.startTime,
    endTime: entry.endTime,
    days: entry.days ? String(entry.days) : '',
    status: entry.status,
    notes: entry.notes ?? '',
  };
}

/**
 * Projects grouped by team: the server offers a team member only their own team's (DEC-028), and
 * an Admin every team's. When editing, the entry's current project stays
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

function teamChoices(options: EntryOptionsDto | undefined, entry?: LogEntryDto): SelectOption[] {
  const choices: SelectOption[] = (options?.teams ?? []).map((team) => ({
    value: team.id,
    label: team.name,
  }));
  if (entry?.withTeam && !choices.some((choice) => choice.value === entry.withTeam?.id)) {
    choices.unshift({ value: entry.withTeam.id, label: `${entry.withTeam.name} (inactive)` });
  }
  return choices;
}

/**
 * Which set of types the form offers (DEC-031): an entry that already has an Admin type keeps
 * that set; an Admin correcting someone else's entry sees the employee types; a new entry follows
 * the signed-in person's role.
 */
function typeRoleFor(userRole: Role, entry?: LogEntryDto, owner?: EntityRef): Role {
  if (entry)
    return ADMIN_ENTRY_TYPES.some((type) => type === entry.entryType) ? 'admin' : 'employee';
  return owner ? 'employee' : userRole;
}

/**
 * DEC-030, DEC-046: whose entry this is and for which day, as one small line. An owner's date is
 * today and cannot be changed, so there is nothing that looks like a field.
 */
function EntryDetails({
  control,
  name,
  owner,
}: {
  control: Control<EntryInput, unknown, EntryData>;
  name: string;
  owner: boolean;
}) {
  const { field, fieldState } = useController({ control, name: 'date' });
  const date = typeof field.value === 'string' ? formatCalendarDate(field.value) : '';
  return (
    <Box role="group" aria-label="Entry details">
      <Typography sx={{ fontWeight: 600 }}>{owner ? name : `${date} · ${name}`}</Typography>
      <Typography
        variant="body2"
        sx={{ color: !owner && fieldState.error ? 'error.main' : 'text.secondary' }}
      >
        {owner
          ? 'The change is recorded in the audit log.'
          : (fieldState.error?.message ?? 'Entries are logged for today only.')}
      </Typography>
    </Box>
  );
}

export interface EntryFormProps {
  /** Present when editing an entry; absent for New Log Entry. */
  entry?: LogEntryDto;
  timeZone: string;
  /**
   * Whose entry an Admin is correcting (ADM12). Absent for the caller's own entries. A correction
   * may use any past date: the today-only rule applies to owners only (DEC-030, D10).
   */
  owner?: EntityRef;
  submitLabel: string;
  onSaved: (result: SaveEntryResponse) => void;
  onCancel?: () => void;
  /** Keeps the save button in view, for a full-page form. */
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
  const typeRole = typeRoleFor(user.role, entry, owner);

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
  // DEC-030: until a type is chosen the status is shown; then only for types that use it.
  const asksStatus = entryType ? usesStatus(entryType) : typeRole !== 'admin';
  const isLeave = entryType === 'leave_off';
  // Leave is not worked time, so it never counts towards the day's hours (D17, DEC-083).
  const minutes =
    !isLeave &&
    startTime &&
    endTime &&
    isValidClockTime(startTime) &&
    isValidClockTime(endTime) &&
    endTime > startTime
      ? durationMinutes(startTime, endTime)
      : null;

  const { projectedHours, overDailyLimit, lastEnd } = useDayProjection({
    scope,
    date,
    entryId: entry?.id,
    minutes,
  });
  useStartTimePrefill({ enabled: !entry, lastEnd, getValues, setValue });

  const setEndTime = (end: string) =>
    setValue('endTime', end, { shouldDirty: true, shouldValidate: isSubmitted });
  const showNotes = notesOpen || Boolean(errors.notes);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await save.mutateAsync(values);
      onSaved(result);
      // EMP10: clear the form for the next task; it usually starts when this one ended.
      if (!entry) {
        reset(blankEntry(values.date, values.entryType === 'leave_off' ? '' : values.endTime));
        setNotesOpen(false);
      }
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <Stack
      component="form"
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      spacing={{ xs: 2, sm: 3 }}
    >
      {formError && <Alert severity="error">{formError}</Alert>}

      <Stack spacing={2}>
        <EntryDetails control={control} name={owner?.name ?? user.name} owner={Boolean(owner)} />
        {owner && (
          <FormTextField
            control={control}
            name="date"
            label="Date"
            type="date"
            helperText="Corrections can use any past date."
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
          />
        )}
      </Stack>

      {typeRole === 'admin' ? (
        <AdminEntryTypeField
          control={control}
          categories={options.data?.categories ?? []}
          current={entry?.category}
        />
      ) : (
        <FormChoiceField
          control={control}
          name="entryType"
          label="Entry type"
          variant="tiles"
          choices={typeChoices(typeRole)}
        />
      )}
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
      {needs === 'team' && (
        <FormSelectField
          control={control}
          name="withTeamId"
          label="Team"
          options={teamChoices(options.data, entry)}
          helperText={
            options.isError
              ? 'Teams could not be loaded. Refresh the page to try again.'
              : 'The team you talked with.'
          }
        />
      )}
      {needs === 'skill' && (
        <>
          <FormSelectField
            control={control}
            name="skillId"
            label="Skill"
            options={skillChoices(options.data, entry)}
            helperText={
              options.isError
                ? 'Skills could not be loaded. Refresh the page to try again.'
                : 'Your own skills.'
            }
          />
          {!owner && (
            <AddSkillField
              onAdded={(skill) =>
                setValue('skillId', skill.id, { shouldDirty: true, shouldValidate: isSubmitted })
              }
            />
          )}
        </>
      )}

      <FormTextField
        control={control}
        name="description"
        label="Description"
        multiline
        minRows={1}
        maxRows={5}
      />

      {isLeave ? (
        <FormSelectField
          control={control}
          name="days"
          label="How many days"
          options={LEAVE_DAY_CHOICES}
          helperText="Leave is taken in whole days, starting today. No times are needed."
        />
      ) : (
        <TimeRangeFields
          control={control}
          startTime={startTime ?? ''}
          minutes={minutes}
          onPickEnd={setEndTime}
        />
      )}
      {overDailyLimit && (
        <Alert severity="warning">
          This brings {owner ? 'their' : 'your'} total for the day to {formatHours(projectedHours)},
          more than {formatHours(ENTRY_POLICY.dailyHoursWarning)}. You can still save it.
        </Alert>
      )}

      {!asksStatus && (
        <Typography sx={{ color: 'text.secondary' }}>
          Status: <strong>Completed</strong> (set automatically)
        </Typography>
      )}
      {asksStatus && (
        <FormChoiceField
          control={control}
          name="status"
          label="Status"
          choices={STATUS_CHOICES}
          helperText={entryType === 'learning' ? LEARNING_COMPLETED_HINT : undefined}
        />
      )}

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

      <EntryFormActions
        submitLabel={submitLabel}
        isSubmitting={isSubmitting}
        onCancel={onCancel}
        sticky={stickyActions}
      />
    </Stack>
  );
}
