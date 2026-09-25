import type { AuthSessionDto } from '@matz/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-error';
import { apiDownload, apiRequest, refreshSession } from './client';
import { sessionStore } from './session-store';

const user: AuthSessionDto['user'] = {
  id: '64b7f0c2a1b2c3d4e5f60718',
  name: 'Ayesha Khan',
  email: 'ayesha@matz.test',
  role: 'admin',
  status: 'active',
  team: null,
  permissions: [],
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });
}

const problem = (status: number, code: string, detail: string, extra: object = {}) =>
  json(status, { type: 'urn:x', title: 'x', status, code, detail, ...extra });

const session = (accessToken: string) => json(200, { data: { accessToken, expiresIn: 900, user } });

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  sessionStore.clear();
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
  it('sends the access token and returns the parsed body', async () => {
    sessionStore.set({ accessToken: 'token-1', expiresIn: 900, user });
    fetchMock.mockResolvedValueOnce(json(200, { data: { ok: true } }));

    const result = await apiRequest<{ data: { ok: boolean } }>('GET', '/teams', {
      query: { page: 2, q: undefined, status: '' },
    });

    expect(result).toEqual({ data: { ok: true } });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/v1/teams?page=2');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token-1');
  });

  it('refreshes an expired access token once and retries the request (ERR04)', async () => {
    sessionStore.set({ accessToken: 'old', expiresIn: 900, user });
    fetchMock
      .mockResolvedValueOnce(problem(401, 'TOKEN_EXPIRED', 'Expired'))
      .mockResolvedValueOnce(session('new'))
      .mockResolvedValueOnce(json(200, { data: 'ok' }));

    await expect(apiRequest('GET', '/teams')).resolves.toEqual({ data: 'ok' });

    expect(fetchMock.mock.calls[1]![0]).toBe('/api/v1/auth/refresh');
    expect(new Headers(fetchMock.mock.calls[2]![1]?.headers).get('Authorization')).toBe(
      'Bearer new',
    );
  });

  it('ends the local session when the refresh also fails (ERR05)', async () => {
    sessionStore.set({ accessToken: 'old', expiresIn: 900, user });
    fetchMock
      .mockResolvedValueOnce(problem(401, 'TOKEN_EXPIRED', 'Expired'))
      .mockResolvedValueOnce(problem(401, 'UNAUTHENTICATED', 'Please sign in to continue.'));

    await expect(apiRequest('GET', '/teams')).rejects.toMatchObject({ status: 401 });
    expect(sessionStore.getAccessToken()).toBeNull();
  });

  it('turns a problem document into an ApiError with field errors (CI03)', async () => {
    fetchMock.mockResolvedValueOnce(
      problem(409, 'CONFLICT', 'This value is already in use.', {
        errors: [{ field: 'name', message: 'Already in use' }],
        referenceId: 'ref-1',
      }),
    );

    const error = await apiRequest('POST', '/teams', { body: { name: 'x' } }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'This value is already in use.',
      fieldErrors: [{ field: 'name', message: 'Already in use' }],
      referenceId: 'ref-1',
    });
  });

  it('reports a network failure as being offline (ERR13)', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(apiRequest('GET', '/teams')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      message: 'You appear to be offline. Check your connection and try again.',
    });
  });

  it('returns undefined for 204 No Content', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(apiRequest('POST', '/auth/logout', { auth: false })).resolves.toBeUndefined();
  });
});

describe('refreshSession', () => {
  it('shares one refresh between callers that ask at the same time', async () => {
    fetchMock.mockResolvedValueOnce(session('fresh'));

    const results = await Promise.all([refreshSession(), refreshSession(), refreshSession()]);

    expect(results).toEqual([true, true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sessionStore.getUser()).toEqual(user);
  });
});

describe('apiDownload (D19 exports)', () => {
  const csv = (fileName: string) =>
    new Response('Employee\r\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });

  it("returns the file with the server's file name", async () => {
    sessionStore.set({ accessToken: 'a1', expiresIn: 900, user });
    fetchMock.mockResolvedValueOnce(csv('matz-skills-2026-09-01-to-2026-09-30.csv'));

    const file = await apiDownload('/reports/skills/export', { format: 'csv', teamId: undefined });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/reports/skills/export?format=csv',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(file.fileName).toBe('matz-skills-2026-09-01-to-2026-09-30.csv');
    expect(await file.blob.text()).toBe('Employee\r\n');
  });

  it('renews an expired access token like any other request', async () => {
    sessionStore.set({ accessToken: 'old', expiresIn: 900, user });
    fetchMock
      .mockResolvedValueOnce(problem(401, 'TOKEN_EXPIRED', 'Your session expired.'))
      .mockResolvedValueOnce(session('new'))
      .mockResolvedValueOnce(csv('matz-entries.csv'));

    const file = await apiDownload('/reports/entries/export', { format: 'csv' });

    expect(file.fileName).toBe('matz-entries.csv');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('turns a refused export into an ApiError', async () => {
    sessionStore.set({ accessToken: 'a1', expiresIn: 900, user });
    fetchMock.mockResolvedValueOnce(problem(403, 'FORBIDDEN', "You don't have access to this."));

    await expect(apiDownload('/reports/skills/export')).rejects.toBeInstanceOf(ApiError);
  });
});
