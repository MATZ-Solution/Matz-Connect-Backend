import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMPANY_NAME } from '../../core/branding';
import { renderAppAt } from '../../test/render';

function respond(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const signedInSession = {
  data: {
    accessToken: 'token',
    expiresIn: 900,
    user: {
      id: '64b7f0c2a1b2c3d4e5f60718',
      name: 'Ayesha Khan',
      email: 'ayesha@matz.test',
      role: 'admin',
      status: 'active',
      team: null,
      permissions: ['employees:manage', 'teams:manage', 'projects:manage', 'skills:manage'],
    },
  },
};

const loginResponse = vi.fn<() => Response>();

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          respond(401, {
            status: 401,
            code: 'UNAUTHENTICATED',
            detail: 'Please sign in to continue.',
          }),
        );
      }
      if (url.endsWith('/auth/login')) return Promise.resolve(loginResponse());
      if (url.includes('/settings'))
        return Promise.resolve(respond(200, { data: { companyTimezone: 'Asia/Karachi' } }));
      return Promise.resolve(
        respond(200, { data: [], meta: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 } }),
      );
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  loginResponse.mockReset();
});

describe('Login screen (EMP01)', () => {
  it('asks for a valid email and a password before submitting', async () => {
    renderAppAt('/login');

    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(loginResponse).not.toHaveBeenCalled();
  });

  it('shows the server message when the credentials are wrong (ERR02)', async () => {
    loginResponse.mockReturnValue(
      respond(401, {
        status: 401,
        code: 'INVALID_CREDENTIALS',
        detail: 'Email or password is incorrect.',
      }),
    );
    renderAppAt('/login');

    await userEvent.type(await screen.findByLabelText('Email'), 'ayesha@matz.test');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });

  it('signs in and returns to the page the user came from (ERR05)', async () => {
    loginResponse.mockReturnValue(respond(200, signedInSession));
    renderAppAt('/login?next=%2Fadmin%2Fteams');

    await userEvent.type(await screen.findByLabelText('Email'), 'ayesha@matz.test');
    await userEvent.type(screen.getByLabelText('Password'), 'correct-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    // The Teams screen is loaded on demand; its first load in the test runner compiles it.
    expect(
      await screen.findByRole('heading', { name: 'Teams', level: 1 }, { timeout: 10_000 }),
    ).toBeInTheDocument();
  });

  it('sends a signed-out visitor from a protected page to the login screen', async () => {
    renderAppAt('/admin/employees');
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('names the company using this installation (DEC-018)', async () => {
    renderAppAt('/login');

    expect(await screen.findByText(COMPANY_NAME)).toBeInTheDocument();
  });

  it('offers "Forgot password?", which opens the reset request (EMP02)', async () => {
    renderAppAt('/login');

    await userEvent.click(await screen.findByRole('link', { name: 'Forgot password?' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Forgot your password?' }),
    ).toBeInTheDocument();
  });
});
