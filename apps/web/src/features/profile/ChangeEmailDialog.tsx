import { zodResolver } from '@hookform/resolvers/zod';
import { emailSchema, friendlyErrorMap } from '@matz/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormDialog } from '../../components/forms/FormDialog';
import { FormTextField } from '../../components/forms/fields';
import { applyServerErrors } from '../../components/forms/server-errors';
import { useAuth } from '../../core/auth/AuthProvider';
import { employeeResource } from '../admin/employees/employees.api';

const schema = z.object({ email: emailSchema });
type FormValues = z.infer<typeof schema>;
const FIELDS = ['email'] as const;

/**
 * Lets an Admin change their own sign-in email from My Profile, instead of having to find
 * themselves in Manage Employees. It calls the same endpoint that screen uses (ADM06), so the
 * same validation, uniqueness check and rules apply; only the Admin role reaches this dialog
 * (EMP03 keeps every other role's profile read-only).
 */
export function ChangeEmailDialog({
  employeeId,
  currentEmail,
  onClose,
}: {
  employeeId: string;
  currentEmail: string;
  onClose: () => void;
}) {
  const { updateUser } = useAuth();
  const update = employeeResource.useUpdate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema, { error: friendlyErrorMap }),
    defaultValues: { email: currentEmail },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null);
    if (email === currentEmail) {
      onClose();
      return;
    }
    try {
      await update.mutateAsync({ id: employeeId, changes: { email } });
      // The server call has already succeeded; reflect it here rather than waiting on a
      // refetch, so the sidebar and this page show the new address straight away.
      updateUser({ email });
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <FormDialog
      open
      title="Change your email"
      submitLabel="Save"
      isSubmitting={isSubmitting}
      error={formError}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <FormTextField
        control={control}
        name="email"
        label="Work email"
        type="email"
        autoFocus
        autoComplete="off"
        helperText="This is also your sign-in username."
      />
    </FormDialog>
  );
}
