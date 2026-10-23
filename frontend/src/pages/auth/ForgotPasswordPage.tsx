import { zodResolver } from '@hookform/resolvers/zod';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import { forgotPasswordSchema, friendlyErrorMap } from '@matz/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link as RouterLink } from 'react-router';
import { FormTextField } from '../../components/forms/fields';
import { applyServerErrors } from '../../components/forms/server-errors';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { requestPasswordReset } from '../../api/hooks/auth.api';

/** EMP02. The reply is the same whether or not the email is registered (D08). */
export function ForgotPasswordPage() {
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema, { error: friendlyErrorMap }),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null);
    try {
      setSentMessage(await requestPasswordReset(email));
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['email']));
    }
  });

  return (
    <AuthLayout
      title="Forgot your password?"
      description="Enter your work email and we'll send you a link to choose a new password."
    >
      {sentMessage ? (
        <Stack spacing={2.5}>
          <Alert severity="success">{sentMessage} The link expires in 1 hour.</Alert>
          <Button component={RouterLink} to="/login" variant="outlined">
            Back to sign in
          </Button>
        </Stack>
      ) : (
        <Stack component="form" onSubmit={(event) => void onSubmit(event)} noValidate spacing={2.5}>
          {formError && <Alert severity="error">{formError}</Alert>}
          <FormTextField
            control={control}
            name="email"
            label="Email"
            type="email"
            autoComplete="username"
            autoFocus
          />
          <Button type="submit" variant="contained" size="large" loading={isSubmitting}>
            Send reset link
          </Button>
          <Link component={RouterLink} to="/login" sx={{ alignSelf: 'center' }}>
            Back to sign in
          </Link>
        </Stack>
      )}
    </AuthLayout>
  );
}
