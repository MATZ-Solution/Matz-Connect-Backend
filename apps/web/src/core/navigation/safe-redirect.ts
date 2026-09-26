/** ASCII control characters. Browsers drop tabs and line breaks from URLs, so "/\t/x" means "//x". */
function hasControlCharacter(text: string): boolean {
  return [...text].some((character) => {
    const code = character.charCodeAt(0);
    return code < 0x20 || code === 0x7f;
  });
}

/**
 * Accepts only a path inside this app, so a crafted "?next=" link cannot send someone to
 * another site after they sign in (an open redirect).
 */
export function safeRedirectPath(value: string | null | undefined): string {
  if (!value?.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/';
  if (hasControlCharacter(value)) return '/';
  return value;
}
