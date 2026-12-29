import { ApiErrorResponse } from './errors';
import { AuthTokensResponse } from './schemas';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string[]>;

  constructor(status: number, body: ApiErrorResponse) {
    super(body.message);
    this.status = status;
    this.code = body.code;
    this.fields = body.fields;
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  onTokensUpdated: (tokens: AuthTokensResponse) => Promise<void> | void;
  onAuthFailure: () => Promise<void> | void;
}

/** A 401 from these means a wrong password, not an expired session. */
const NO_REFRESH = ['/auth/login', '/auth/login/code', '/auth/refresh'];

export function createApiClient(config: ApiClientConfig) {
  let refreshPromise: Promise<string | null> | null = null;

  async function tryRefresh(): Promise<string | null> {
    if (refreshPromise) return refreshPromise;
    const refreshToken = config.getRefreshToken();
    if (!refreshToken) return null;

    refreshPromise = (async () => {
      try {
        const res = await fetch(`${config.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          // A busy or failing server is not a reason to log somebody out.
          if (res.status === 401) await config.onAuthFailure();
          return null;
        }
        const data = (await res.json()) as AuthTokensResponse;
        await config.onTokensUpdated(data);
        return data.accessToken;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  }

  async function request<T>(
    path: string,
    options: RequestInit & { idempotencyKey?: string; skipAuth?: boolean } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };

    if (!options.skipAuth) {
      const token = config.getAccessToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }
    if (options.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    let res = await fetch(`${config.baseUrl}${path}`, {
      ...options,
      headers,
    });

    if (res.status === 401 && !options.skipAuth && !NO_REFRESH.includes(path)) {
      const newToken = await tryRefresh();
      if (newToken) {
        headers['Authorization'] = `Bearer ${newToken}`;
        res = await fetch(`${config.baseUrl}${path}`, { ...options, headers });
      }
    }

    if (!res.ok) {
      let body: ApiErrorResponse = {
        code: 'UNKNOWN_ERROR',
        message: `Request failed with status ${res.status}`,
      };
      try {
        body = (await res.json()) as ApiErrorResponse;
      } catch {
        // non-JSON error
      }
      throw new ApiClientError(res.status, body);
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  return {
    get: <T>(path: string) => request<T>(path, { method: 'GET' }),
    post: <T>(
      path: string,
      body?: unknown,
      opts?: { idempotencyKey?: string; skipAuth?: boolean },
    ) =>
      request<T>(path, {
        method: 'POST',
        body: body !== undefined ? JSON.stringify(body) : undefined,
        ...opts,
      }),
    put: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: 'PUT',
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
    patch: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: 'PATCH',
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
    del: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: 'DELETE',
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
  };
}
