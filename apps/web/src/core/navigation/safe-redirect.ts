/**
 * Accepts only a path inside this app, so a crafted "?next=" link cannot send someone to
 * another site after they sign in (an open redirect).
 */
export function safeRedirectPath(value: string | null | undefined): string {
  if (!value?.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/';
  return value;
}
