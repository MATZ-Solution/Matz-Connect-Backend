import { zodResolver } from '@hookform/resolvers/zod';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { changePasswordSchema, friendlyErrorMap } from '@matz/shared';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useNotify } from '../../components/feedback/Notifier';
import { FormTextField } from '../../components/forms/fields';
import { PasswordRules } from '../../components/forms/PasswordRules';
import { applyServerErrors } from '../../components/forms/server-errors';
import { useChangePassword } from '../../api/hooks/entries.api';

const passwordFormSchema = changePasswordSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  });

const EMPTY_FORM = { currentPassword: '', newPassword: '', confirmPassword: '' };

/** The one thing on My Profile that can change: the password, after entering the current one (EMP04). */
export function ChangePasswordCard() {
  const notify = useNotify();
  const changePassword = useChangePassword();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    reset,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordFormSchema, { error: friendlyErrorMap }),
    defaultValues: EMPTY_FORM,
  });

  const typed = useWatch({ control, name: 'newPassword' });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    setFormError(null);
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      reset(EMPTY_FORM);
      notify('Password changed. Your other devices have been signed out.');
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['currentPassword', 'newPassword']));
    }
  });

  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Typography variant="h2" sx={{ mb: 2 }}>
        Change password
      </Typography>
      <Stack component="form" onSubmit={(event) => void onSubmit(event)} noValidate spacing={2.5}>
        {formError && <Alert severity="error">{formError}</Alert>}
        <FormTextField
          control={control}
          name="currentPassword"
          label="Current password"
          type="password"
          autoComplete="current-password"
        />
        <FormTextField
          control={control}
          name="newPassword"
          label="New password"
          type="password"
          autoComplete="new-password"
        />
        <PasswordRules password={typed} />
        <FormTextField
          control={control}
          name="confirmPassword"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
        />
        <Button
          type="submit"
          variant="contained"
          loading={isSubmitting}
          sx={{ alignSelf: 'flex-start' }}
        >
          Change password
        </Button>
      </Stack>
    </Paper>
  );
}
