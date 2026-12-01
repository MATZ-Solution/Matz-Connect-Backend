import { zodResolver } from '@hookform/resolvers/zod';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import {
  ERROR_CODES,
  PRODUCT_NAME,
  friendlyErrorMap,
  passwordSchema,
  type AccountLinkPurpose,
} from '@matz/shared';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { FormTextField } from '../../components/forms/fields';
import { PasswordRules } from '../../components/forms/PasswordRules';
import { applyServerErrors } from '../../components/forms/server-errors';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { ApiError } from '../../api/api-error';
import { setPassword } from '../../api/hooks/auth.api';

const newPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  });

const COPY: Readonly<
  Record<AccountLinkPurpose, { title: string; description: string; submit: string }>
> = {
  invite: {
    title: 'Set your password',
    description: `Welcome to ${PRODUCT_NAME}. Choose a password to finish setting up your account.`,
    submit: 'Set password',
  },
  reset: {
    title: 'Choose a new password',
    description: 'Your new password replaces the old one and signs you out on other devices.',
    submit: 'Save new password',
  },
};

/** Opened from an invitation or reset email (D06). The link carries its token after "#token=". */
export function SetPasswordPage({ purpose }: { purpose: AccountLinkPurpose }) {
  const copy = COPY[purpose];
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('token'));
  const [done, setDone] = useState(false);
  const [linkProblem, setLinkProblem] = useState<string | null>(
    token ? null : 'This link is incomplete. Open it again from your email, or ask for a new one.',
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Keep the one-time token out of the address bar and browser history once it has been read.
  useEffect(() => {
    if (location.hash) void navigate({ pathname: location.pathname, hash: '' }, { replace: true });
  }, [location.hash, location.pathname, navigate]);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(newPasswordSchema, { error: friendlyErrorMap }),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const typed = useWatch({ control, name: 'password' });

  const onSubmit = handleSubmit(async ({ password }) => {
    if (!token) return;
    setFormError(null);
    try {
      await setPassword({ token, password });
      setDone(true);
    } catch (error) {
      if (error instanceof ApiError && error.code === ERROR_CODES.INVALID_OR_EXPIRED_LINK) {
        setLinkProblem(error.message);
      } else {
        setFormError(applyServerErrors(error, setError, ['password']));
      }
    }
  });

  if (done) {
    return (
      <AuthLayout title="Password saved" description="You can now sign in with your new password.">
        <Button component={RouterLink} to="/login" variant="contained" size="large" fullWidth>
          Go to sign in
        </Button>
      </AuthLayout>
    );
  }

  if (linkProblem) {
    return (
      <AuthLayout title={copy.title}>
        <Stack spacing={2.5}>
          <Alert severity="error">{linkProblem}</Alert>
          <Button component={RouterLink} to="/forgot-password" variant="contained">
            Request a new link
          </Button>
          <Link component={RouterLink} to="/login" sx={{ alignSelf: 'center' }}>
            Back to sign in
          </Link>
        </Stack>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={copy.title} description={copy.description}>
      <Stack component="form" onSubmit={(event) => void onSubmit(event)} noValidate spacing={2.5}>
        {formError && <Alert severity="error">{formError}</Alert>}
        <FormTextField
          control={control}
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          autoFocus
        />
        <PasswordRules password={typed} />
        <FormTextField
          control={control}
          name="confirmPassword"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
        />
        <Button type="submit" variant="contained" size="large" loading={isSubmitting}>
          {copy.submit}
        </Button>
      </Stack>
    </AuthLayout>
  );
}
