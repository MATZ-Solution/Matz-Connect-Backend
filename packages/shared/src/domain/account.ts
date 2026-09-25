/** D06: one emailed single-use link process serves invitations and password resets. */
export const ACCOUNT_LINK_PURPOSES = ['invite', 'reset'] as const;
export type AccountLinkPurpose = (typeof ACCOUNT_LINK_PURPOSES)[number];

/**
 * Web app pages that emailed links open. The token travels in the URL fragment (#token=…),
 * which browsers never send to the server, so it stays out of server and proxy logs.
 */
export const ACCOUNT_LINK_PATHS: Readonly<Record<AccountLinkPurpose, string>> = {
  invite: '/welcome',
  reset: '/reset-password',
};
