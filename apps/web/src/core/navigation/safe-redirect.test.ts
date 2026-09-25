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
});
