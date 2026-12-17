import { zodResolver } from '@hookform/resolvers/zod';
import {
  EMPLOYEE_STATUS_LABELS,
  INITIAL_EMPLOYEE_STATUSES,
  PERSON_NAME_MESSAGE,
  ROLES,
  ROLE_LABELS,
  formatCnicInput,
  formatPhoneInput,
  friendlyErrorMap,
  isCurrentEmployee,
  onlyNameCharacters,
  roleRequiresTeam,
  todayIn,
  toOptions,
  updateEmployeeSchema,
  type EmployeeDto,
  type UpdateEmployeeData,
  type UpdateEmployeeInput,
} from '@matz/shared';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNotify } from '../../../components/feedback/Notifier';
import { FormDialog } from '../../../components/forms/FormDialog';
import { changedFields } from '../../../components/forms/changed-fields';
import { FormSelectField, FormTextField } from '../../../components/forms/fields';
import { FormSection, FullWidth } from '../../../components/forms/FormSection';
import { applyServerErrors } from '../../../components/forms/server-errors';
import { browserTimeZone, useAppSettings } from '../../../hooks/useAppSettings';
import { teamChoices } from '../teams/team-options';
import { useTeamOptions } from '../../../api/hooks/teams.api';
import { employeeResource } from '../../../api/hooks/employees.api';
import { DateOfBirthField } from './DateOfBirthField';

const ROLE_OPTIONS = toOptions(ROLES, ROLE_LABELS);
const STATUS_OPTIONS = toOptions(INITIAL_EMPLOYEE_STATUSES, EMPLOYEE_STATUS_LABELS);
const FIELDS = [
  'name',
  'email',
  'role',
  'teamId',
  'status',
  'joinedAt',
  'cnic',
  'phone',
  'currentAddress',
  'permanentAddress',
  'dateOfBirth',
] as const;
/** DEC-071: the Full name box drops numbers and symbols, and says so. */
const NAME_REFUSAL = { clean: onlyNameCharacters, message: PERSON_NAME_MESSAGE };
/** DEC-082: the CNIC box takes digits only and puts the dashes in as they are typed. */
const CNIC_REFUSAL = {
  clean: formatCnicInput,
  message: 'Only numbers: the dashes go in by themselves',
};
const PHONE_REFUSAL = {
  clean: formatPhoneInput,
  message: 'Only numbers, spaces, dashes and a leading +',
};
const IDENTITY_FIELDS = ['cnic', 'phone', 'currentAddress', 'permanentAddress'] as const;

/** DEC-082: someone new must have all four; someone added before may have them filled in later. */
const newEmployeeSchema = updateEmployeeSchema.superRefine((values, ctx) => {
  for (const field of IDENTITY_FIELDS) {
    if (!values[field]) ctx.addIssue({ code: 'custom', path: [field], message: 'Required' });
  }
});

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
    cnic: employee.cnic ?? '',
    phone: employee.phone ?? '',
    currentAddress: employee.currentAddress ?? '',
    permanentAddress: employee.permanentAddress ?? '',
    dateOfBirth: employee.dateOfBirth ?? '',
  };

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { isSubmitting },
  } = useForm<UpdateEmployeeInput, unknown, UpdateEmployeeData>({
    // A field is checked once it is left, then on every change: mistakes show early, not mid-word.
    mode: 'onTouched',
    // The update schema validates every field and the D20 team rule; all fields are filled in.
    resolver: zodResolver(employee ? updateEmployeeSchema : newEmployeeSchema, {
      error: friendlyErrorMap,
    }),
    defaultValues: original ?? {
      name: '',
      email: '',
      role: 'employee',
      teamId: null,
      status: 'onboarding',
      joinedAt: todayIn(settings.data?.companyTimezone ?? browserTimeZone()),
      cnic: '',
      phone: '',
      currentAddress: '',
      permanentAddress: '',
      dateOfBirth: '',
    },
  });
  const role = useWatch({ control, name: 'role' });
  const currentAddress = useWatch({ control, name: 'currentAddress' });
  const showStatus = !employee || isCurrentEmployee(employee.status);
  // DEC-089: most people live where they come from, so one tick fills the second address.
  const [sameAddress, setSameAddress] = useState(
    Boolean(original?.currentAddress && original.currentAddress === original.permanentAddress),
  );
  useEffect(() => {
    if (sameAddress) {
      setValue('permanentAddress', currentAddress ?? '', {
        shouldDirty: true,
        shouldValidate: Boolean(currentAddress),
      });
    }
  }, [sameAddress, currentAddress, setValue]);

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
          cnic: values.cnic ?? '',
          phone: values.phone ?? '',
          currentAddress: values.currentAddress ?? '',
          permanentAddress: values.permanentAddress ?? '',
          dateOfBirth: values.dateOfBirth,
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
      maxWidth="md"
    >
      <FormSection title="Work">
        <FullWidth>
          <FormTextField
            control={control}
            name="name"
            label="Full name"
            autoComplete="off"
            autoFocus
            refuse={NAME_REFUSAL}
            slotProps={{ htmlInput: { autoCapitalize: 'words', spellCheck: false } }}
          />
        </FullWidth>
        <FullWidth>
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
            slotProps={{
              htmlInput: { inputMode: 'email', autoCapitalize: 'none', spellCheck: false },
            }}
          />
        </FullWidth>
        <FormSelectField control={control} name="role" label="Role" options={ROLE_OPTIONS} />
        <FormSelectField
          control={control}
          name="teamId"
          label={role && !roleRequiresTeam(role) ? 'Team (optional)' : 'Team'}
          options={teamChoices(teams.data, employee?.team ?? null)}
          emptyOption={role && !roleRequiresTeam(role) ? 'No team' : undefined}
        />
        {showStatus && (
          <FormSelectField
            control={control}
            name="status"
            label="Status"
            options={STATUS_OPTIONS}
            helperText="Onboarding works exactly like Active."
          />
        )}
        <FormTextField
          control={control}
          name="joinedAt"
          label="Joined"
          type="date"
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </FormSection>
      <FormSection title="Personal details">
        <FormTextField
          control={control}
          name="cnic"
          label="CNIC number"
          autoComplete="off"
          placeholder="12345-1234567-1"
          refuse={CNIC_REFUSAL}
          helperText="13 digits. The dashes go in by themselves."
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 15 } }}
        />
        <FormTextField
          control={control}
          name="phone"
          label="Contact number"
          type="tel"
          autoComplete="off"
          placeholder="0300-1234567"
          refuse={PHONE_REFUSAL}
          helperText="A Pakistani mobile number."
          slotProps={{ htmlInput: { inputMode: 'tel', maxLength: 18 } }}
        />
        <DateOfBirthField control={control} name="dateOfBirth" />
        <FullWidth>
          <FormTextField
            control={control}
            name="currentAddress"
            label="Current address"
            autoComplete="off"
            placeholder="House, street, area and city"
            multiline
            minRows={2}
          />
        </FullWidth>
        <FullWidth>
          <FormControlLabel
            control={
              <Checkbox
                checked={sameAddress}
                onChange={(event) => setSameAddress(event.target.checked)}
              />
            }
            label="Permanent address is the same"
            sx={{ mt: -1 }}
          />
          {!sameAddress && (
            <FormTextField
              control={control}
              name="permanentAddress"
              label="Permanent address"
              autoComplete="off"
              placeholder="House, street, area and city"
              multiline
              minRows={2}
            />
          )}
        </FullWidth>
      </FormSection>
    </FormDialog>
  );
}
