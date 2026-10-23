import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from './safe-redirect';

describe('safeRedirectPath (ERR05: return to the page you were on)', () => {
  it.each(['/admin/employees', '/admin/teams?page=2', '/'])('keeps the in-app path %s', (path) => {
    expect(safeRedirectPath(path)).toBe(path);
  });

  it.each([
    'https://evil.example',
    '//evil.example/login',
    '/\\evil.example',
    'javascript:alert(1)',
    '',
    null,
  ])('falls back to the home page for %j', (value) => {
    expect(safeRedirectPath(value)).toBe('/');
  });

  // Browsers drop tabs and line breaks from URLs, which would turn these into "//evil.example".
  it.each(['/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '/\u0000/evil.example'])(
    'refuses a path with a control character, %j',
    (value) => {
      expect(safeRedirectPath(value)).toBe('/');
    },
  );
});
