import { zodResolver } from '@hookform/resolvers/zod';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import { friendlyErrorMap, loginSchema } from '@matz/shared';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link as RouterLink } from 'react-router';
import { FormTextField } from '../../components/forms/fields';
import { applyServerErrors } from '../../components/forms/server-errors';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { useAuth } from '../../core/auth/AuthProvider';
import {
  forgetRememberedAccount,
  readRememberedAccount,
  type RememberedAccount,
} from '../../core/auth/remembered-account';
import { firstName } from '../../core/format/format';
import { DemoAccountsPanel } from './DemoAccountsPanel';
import { WelcomeBackCard } from './WelcomeBackCard';

/**
 * EMP01. After signing in, PublicOnlyRoute sends the user on to where they were going.
 *
 * A browser that has signed in before shows a WelcomeBackCard instead of a blank email field
 * (the email alone is not a secret): the person still has to type their password, but not their
 * email, and one click on the card jumps straight to it. "Not you?" clears it and shows the
 * ordinary form. Signing out on purpose is left alone on purpose — it still asks for both, same
 * as a browser that has never signed in here.
 */
export function LoginPage() {
  const { signIn } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [account, setAccount] = useState<RememberedAccount | null>(() => readRememberedAccount());
  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema, { error: friendlyErrorMap }),
    defaultValues: { email: account?.email ?? '', password: '' },
  });

  useEffect(() => {
    if (account) setFocus('password');
  }, [account, setFocus]);

  const onSubmit = handleSubmit(async (credentials) => {
    setFormError(null);
    try {
      await signIn(credentials);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['email', 'password']));
    }
  });

  const useAnotherAccount = () => {
    forgetRememberedAccount();
    setAccount(null);
    setValue('email', '');
  };

  const fillIn = (credentials: { email: string; password: string }) => {
    forgetRememberedAccount();
    setAccount(null);
    setFormError(null);
    setValue('email', credentials.email);
    setValue('password', credentials.password);
  };

  return (
    <AuthLayout
      title={account ? `Welcome back, ${firstName(account.name)}` : 'Sign in'}
      description={account ? undefined : 'Use your work email and password.'}
      aside={<DemoAccountsPanel onPick={fillIn} />}
    >
      {account && (
        <WelcomeBackCard
          account={account}
          onContinue={() => setFocus('password')}
          onUseAnother={useAnotherAccount}
        />
      )}
      <Stack component="form" onSubmit={(event) => void onSubmit(event)} noValidate spacing={2.5}>
        {formError && <Alert severity="error">{formError}</Alert>}
        {!account && (
          <FormTextField
            control={control}
            name="email"
            label="Email"
            type="email"
            autoComplete="username"
            autoFocus
          />
        )}
        <FormTextField
          control={control}
          name="password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((shown) => !shown)}
                    edge="end"
                  >
                    {showPassword ? <VisibilityOffOutlined /> : <VisibilityOutlined />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
        <Button type="submit" variant="contained" size="large" loading={isSubmitting}>
          {account ? `Sign in as ${firstName(account.name)}` : 'Sign in'}
        </Button>
        <Link component={RouterLink} to="/forgot-password" sx={{ alignSelf: 'center' }}>
          Forgot password?
        </Link>
      </Stack>
    </AuthLayout>
  );
}
