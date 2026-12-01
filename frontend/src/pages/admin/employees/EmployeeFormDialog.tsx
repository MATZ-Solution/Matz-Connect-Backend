import { zodResolver } from '@hookform/resolvers/zod';
import {
  EMPLOYEE_STATUS_LABELS,
  INITIAL_EMPLOYEE_STATUSES,
  PERSON_NAME_MESSAGE,
  ROLES,
  ROLE_LABELS,
  friendlyErrorMap,
  isCurrentEmployee,
  onlyNameCharacters,
  roleRequiresTeam,
  todayIn,
  toOptions,
  updateEmployeeSchema,
  type EmployeeDto,
  type UpdateEmployeeData,
} from '@matz/shared';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNotify } from '../../../components/feedback/Notifier';
import { FormDialog } from '../../../components/forms/FormDialog';
import { changedFields } from '../../../components/forms/changed-fields';
import { FormSelectField, FormTextField } from '../../../components/forms/fields';
import { applyServerErrors } from '../../../components/forms/server-errors';
import { browserTimeZone, useAppSettings } from '../../../hooks/useAppSettings';
import { teamChoices } from '../teams/team-options';
import { useTeamOptions } from '../../../api/hooks/teams.api';
import { employeeResource } from '../../../api/hooks/employees.api';

const ROLE_OPTIONS = toOptions(ROLES, ROLE_LABELS);
const STATUS_OPTIONS = toOptions(INITIAL_EMPLOYEE_STATUSES, EMPLOYEE_STATUS_LABELS);
const FIELDS = ['name', 'email', 'role', 'teamId', 'status', 'joinedAt'] as const;
/** DEC-071: the Full name box drops numbers and symbols, and says so. */
const NAME_REFUSAL = { clean: onlyNameCharacters, message: PERSON_NAME_MESSAGE };

/**
 * Add an employee (ADM05) or edit their details, role and team (ADM06). Deactivation and
 * reactivation are separate row actions, so a deactivated employee's status is not edited here.
 */
export function EmployeeFormDialog({
  employee,
  onClose,
}: {
  employee: EmployeeDto | null;
  onClose: () => void;
}) {
  const notify = useNotify();
  const settings = useAppSettings();
  const teams = useTeamOptions();
  const create = employeeResource.useCreate();
  const update = employeeResource.useUpdate();
  const [formError, setFormError] = useState<string | null>(null);

  const original = employee && {
    name: employee.name,
    email: employee.email,
    role: employee.role,
    teamId: employee.team?.id ?? null,
    status: employee.status,
    joinedAt: employee.joinedAt,
  };

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    // The update schema validates every field and the D20 team rule; all fields are filled in.
    resolver: zodResolver(updateEmployeeSchema, { error: friendlyErrorMap }),
    defaultValues: original ?? {
      name: '',
      email: '',
      role: 'employee',
      teamId: null,
      status: 'onboarding',
      joinedAt: todayIn(settings.data?.companyTimezone ?? browserTimeZone()),
    },
  });
  const role = useWatch({ control, name: 'role' });
  const showStatus = !employee || isCurrentEmployee(employee.status);

  const onSubmit = handleSubmit(async (values: UpdateEmployeeData) => {
    setFormError(null);
    try {
      if (employee && original) {
        const changes = changedFields(values, original);
        if (Object.keys(changes).length > 0) await update.mutateAsync({ id: employee.id, changes });
        notify(`${values.name ?? employee.name} was updated.`);
      } else {
        const { meta } = await create.mutateAsync({
          name: values.name ?? '',
          email: values.email ?? '',
          role: values.role ?? 'employee',
          teamId: values.teamId ?? null,
          status: values.status === 'active' ? 'active' : 'onboarding',
          joinedAt: values.joinedAt,
        });
        if (meta.invitation.emailSent) {
          notify(`${values.name} was added and invited by email.`);
        } else {
          notify(
            `${values.name} was added, but the invitation email could not be sent. Use "Resend invitation" to try again.`,
            'warning',
          );
        }
      }
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <FormDialog
      open
      title={employee ? `Edit ${employee.name}` : 'Add employee'}
      submitLabel={employee ? 'Save' : 'Add and invite'}
      isSubmitting={isSubmitting}
      error={formError}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <FormTextField
        control={control}
        name="name"
        label="Full name"
        autoComplete="off"
        autoFocus
        refuse={NAME_REFUSAL}
      />
      <FormTextField
        control={control}
        name="email"
        label="Work email"
        type="email"
        autoComplete="off"
        helperText={
          employee
            ? 'This is their sign-in username.'
            : 'They will receive an invitation to set their own password.'
        }
      />
      <FormSelectField control={control} name="role" label="Role" options={ROLE_OPTIONS} />
      <FormSelectField
        control={control}
        name="teamId"
        label="Team"
        options={teamChoices(teams.data, employee?.team ?? null)}
        emptyOption={role && !roleRequiresTeam(role) ? 'No team' : undefined}
        helperText={role && !roleRequiresTeam(role) ? 'Optional for Admins.' : undefined}
      />
      {showStatus && (
        <FormSelectField
          control={control}
          name="status"
          label="Status"
          options={STATUS_OPTIONS}
          helperText="Onboarding employees use the app exactly like Active ones."
        />
      )}
      <FormTextField
        control={control}
        name="joinedAt"
        label="Joined"
        type="date"
        slotProps={{ inputLabel: { shrink: true } }}
      />
    </FormDialog>
  );
}
