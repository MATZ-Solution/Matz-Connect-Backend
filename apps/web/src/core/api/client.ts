import {
  API_BASE_PATH,
  ERROR_CODES,
  type AuthSessionDto,
  type ErrorCode,
  type ItemResponse,
  type ProblemDetails,
} from '@matz/shared';
import { ApiError } from './api-error';
import { sessionStore } from './session-store';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  body?: unknown;
  query?: QueryParams;
  /** Send the access token and refresh it when it expires. Off for the sign-in endpoints. */
  auth?: boolean;
}

const SESSION_ERRORS: readonly ErrorCode[] = [
  ERROR_CODES.TOKEN_EXPIRED,
  ERROR_CODES.UNAUTHENTICATED,
];

function buildUrl(path: string, query?: QueryParams): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return `${API_BASE_PATH}${path}${search ? `?${search}` : ''}`;
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as Partial<ProblemDetails> | null;
  if (!body?.code || !body.detail) return ApiError.unexpected(response.status);
  return new ApiError(response.status, body.code, body.detail, body.errors ?? [], body.referenceId);
}

async function send(method: HttpMethod, path: string, options: RequestOptions): Promise<Response> {
  const headers = new Headers({ Accept: 'application/json' });
  const token = options.auth === false ? null : sessionStore.getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');

  try {
    return await fetch(buildUrl(path, options.query), {
      method,
      headers,
      credentials: 'same-origin',
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch {
    throw ApiError.offline();
  }
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Exchanges the refresh cookie for a new access token (D07). Concurrent callers share one
 * request, because the server replaces the refresh token on every use.
 */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    try {
      const response = await send('POST', '/auth/refresh', { auth: false });
      if (!response.ok) {
        sessionStore.clear();
        return false;
      }
      const { data } = (await response.json()) as ItemResponse<AuthSessionDto>;
      sessionStore.set(data);
      return true;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

/**
 * Sends a request with the access token, renewing the token once if it has expired (D07), and
 * turns any error response into an ApiError.
 */
async function authorisedFetch(
  method: HttpMethod,
  path: string,
  options: RequestOptions,
): Promise<Response> {
  let response = await send(method, path, options);

  if (response.status === 401 && options.auth !== false) {
    const error = await toApiError(response.clone());
    if (SESSION_ERRORS.includes(error.code) && (await refreshSession())) {
      response = await send(method, path, options);
    }
  }

  if (!response.ok) {
    const error = await toApiError(response);
    if (response.status === 401 && options.auth !== false) sessionStore.clear();
    throw error;
  }
  return response;
}

/** Calls the API and returns the parsed JSON body, or undefined for 204 No Content. */
export async function apiRequest<T>(
  method: HttpMethod,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const response = await authorisedFetch(method, path, options);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export interface DownloadedFile {
  blob: Blob;
  fileName: string;
}

const FALLBACK_FILE_NAME = 'download';

function attachmentFileName(disposition: string | null): string {
  return /filename="([^"]+)"/.exec(disposition ?? '')?.[1] ?? FALLBACK_FILE_NAME;
}

/** Fetches a file the API sends as an attachment, such as a report export (D19). */
export async function apiDownload(path: string, query?: QueryParams): Promise<DownloadedFile> {
  const response = await authorisedFetch('GET', path, { query });
  return {
    blob: await response.blob(),
    fileName: attachmentFileName(response.headers.get('Content-Disposition')),
  };
}
