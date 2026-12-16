import { zodResolver } from '@hookform/resolvers/zod';
import Typography from '@mui/material/Typography';
import { adminSetPasswordSchema, friendlyErrorMap, type EmployeeDto } from '@matz/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useNotify } from '../../../components/feedback/Notifier';
import { FormDialog } from '../../../components/forms/FormDialog';
import { FormTextField } from '../../../components/forms/fields';
import { applyServerErrors } from '../../../components/forms/server-errors';
import { useSetEmployeePassword } from '../../../api/hooks/employees.api';

const setPasswordFormSchema = adminSetPasswordSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  });

/**
 * DEC-082: the Admin gives someone a new password directly, for when an emailed link will not do.
 * The box goes red as it is typed and says what is missing, like every new password (DEC-076).
 */
export function SetPasswordDialog({
  employee,
  onClose,
}: {
  employee: EmployeeDto;
  onClose: () => void;
}) {
  const notify = useNotify();
  const setPassword = useSetEmployeePassword();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(setPasswordFormSchema, { error: friendlyErrorMap }),
    mode: 'onChange',
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setFormError(null);
    try {
      await setPassword.mutateAsync({ employeeId: employee.id, password });
      notify(`${employee.name} has a new password and was signed out everywhere.`);
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['password']));
    }
  });

  return (
    <FormDialog
      open
      title={`Set a new password for ${employee.name}`}
      submitLabel="Set password"
      isSubmitting={isSubmitting}
      error={formError}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        They are signed out on every device and sign in with this password next. Tell them the
        password in person; it is not emailed.
      </Typography>
      <FormTextField
        control={control}
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        autoFocus
      />
      <FormTextField
        control={control}
        name="confirmPassword"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
      />
    </FormDialog>
  );
}
