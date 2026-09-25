import { zodResolver } from '@hookform/resolvers/zod';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PASSWORD_POLICY, ROLE_LABELS, changePasswordSchema, friendlyErrorMap } from '@matz/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useNotify } from '../../components/feedback/Notifier';
import { FormTextField } from '../../components/forms/fields';
import { applyServerErrors } from '../../components/forms/server-errors';
import { PageHeader } from '../../components/layout/PageHeader';
import { useCurrentUser } from '../../core/auth/AuthProvider';
import { useChangePassword } from '../entries/entries.api';

const passwordFormSchema = changePasswordSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  });

const EMPTY_FORM = { currentPassword: '', newPassword: '', confirmPassword: '' };

/** My Profile (EMP03, EMP04): account details are read-only; only the password can change. */
export function ProfilePage() {
  const user = useCurrentUser();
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

  const details: [string, string][] = [
    ['Name', user.name],
    ['Email', user.email],
    ['Team', user.team?.name ?? 'No team'],
    ['Role', ROLE_LABELS[user.role]],
  ];

  return (
    <>
      <PageHeader title="My profile" />
      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          alignItems: 'start',
        }}
      >
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography variant="h2" sx={{ mb: 2 }}>
            Account
          </Typography>
          <Box
            component="dl"
            sx={{
              m: 0,
              display: 'grid',
              gridTemplateColumns: 'max-content 1fr',
              columnGap: 3,
              rowGap: 1.5,
            }}
          >
            {details.map(([label, value]) => (
              <Box key={label} sx={{ display: 'contents' }}>
                <Typography component="dt" sx={{ color: 'text.secondary' }}>
                  {label}
                </Typography>
                <Typography component="dd" sx={{ m: 0, fontWeight: 600, overflowWrap: 'anywhere' }}>
                  {value}
                </Typography>
              </Box>
            ))}
          </Box>
          <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
            To change these details, ask an Admin.
          </Typography>
        </Paper>

        <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography variant="h2" sx={{ mb: 2 }}>
            Change password
          </Typography>
          <Stack
            component="form"
            onSubmit={(event) => void onSubmit(event)}
            noValidate
            spacing={2.5}
          >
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
              helperText={`At least ${PASSWORD_POLICY.minLength} characters.`}
            />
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
      </Box>
    </>
  );
}
