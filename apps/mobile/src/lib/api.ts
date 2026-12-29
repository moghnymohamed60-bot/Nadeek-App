import { ApiClientError, createApiClient } from '@sportex/shared';
import { tr } from '@sportex/ui';
import { QueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/store/auth';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';
export const CLUB_SLUG = process.env.EXPO_PUBLIC_CLUB_SLUG ?? 'gezira';

export const api = createApiClient({
  baseUrl: API_URL,
  getAccessToken: () => useAuth.getState().accessToken,
  getRefreshToken: () => useAuth.getState().refreshToken,
  onTokensUpdated: (tokens) => useAuth.getState().setAuth(tokens),
  onAuthFailure: () => useAuth.getState().clearAuth(),
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // The server's answer will not change on a second try. A dropped connection might come back.
      retry: (count, err) => !(err instanceof ApiClientError && err.status < 500) && count < 2,
      staleTime: 15_000,
    },
  },
});

export const isOffline = (err: unknown) => !(err instanceof ApiClientError);
export const codeOf = (err: unknown) => (err instanceof ApiClientError ? err.code : 'OFFLINE');

export function errorText(err: unknown): string {
  if (err instanceof ApiClientError) {
    const field = err.fields && Object.values(err.fields)[0]?.[0];
    return field ?? err.message;
  }
  return tr('No connection. Check your internet and try again.');
}

/** Reads one address of the API. The address is also the cache key. */
export function useApi<T>(path: string | null | false) {
  return useQuery<T>({
    queryKey: [path],
    queryFn: () => api.get<T>(path as string),
    enabled: !!path,
  });
}

/** Sends a change, then refreshes whatever is on screen. */
export function useSend<I, O>(send: (input: I) => Promise<O>, onSuccess?: (out: O, input: I) => void) {
  return useMutation<O, unknown, I>({
    mutationFn: send,
    onSuccess: (out, input) => {
      void queryClient.invalidateQueries();
      onSuccess?.(out, input);
    },
  });
}

/** One key per attempt, so that a repeated tap or a lost answer never charges twice. */
export const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
