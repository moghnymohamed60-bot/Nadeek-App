'use client';

import { ApiClientError, AuthTokensResponse, AuthUser, createApiClient } from '@sportex/shared';
import { QueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';
export const CLUB_SLUG = process.env.NEXT_PUBLIC_CLUB_SLUG ?? 'gezira';
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: (n, err) => !(err instanceof ApiClientError && err.status < 500) && n < 2 } },
});

const KEY = 'sportex_console_session';
const listeners = new Set<() => void>();
let raw: string | null | undefined;
let session: AuthTokensResponse | null = null;

/** Kept for this tab only, so closing the tab of a shared computer ends the session. */
function read() {
  if (raw === undefined && typeof window !== 'undefined') {
    raw = sessionStorage.getItem(KEY);
    session = raw ? (JSON.parse(raw) as AuthTokensResponse) : null;
  }
  return session;
}
export function setSession(next: AuthTokensResponse | null) {
  if (next?.user.id !== session?.user.id) queryClient.clear();
  session = next;
  raw = next ? JSON.stringify(next) : null;
  if (raw) sessionStorage.setItem(KEY, raw);
  else sessionStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}
/** undefined while the page is still loading, null when nobody is logged in. */
export function useUser(): AuthUser | null | undefined {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, read, () => undefined);
  return s === undefined ? undefined : (s?.user ?? null);
}

export const api = createApiClient({
  baseUrl: API_URL,
  getAccessToken: () => read()?.accessToken ?? null,
  getRefreshToken: () => read()?.refreshToken ?? null,
  onTokensUpdated: setSession,
  onAuthFailure: () => setSession(null),
});

export async function logOut() {
  const refreshToken = read()?.refreshToken;
  if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => {});
  setSession(null);
}

/** Documents need the login too, so they cannot be opened with a plain link. */
export async function openFile(path: string) {
  const load = () => fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${read()?.accessToken}` } });
  let res = await load();
  if (res.status === 401) {
    await api.get('/auth/me');
    res = await load();
  }
  if (!res.ok) throw new ApiClientError(res.status, await res.json());
  return URL.createObjectURL(await res.blob());
}

export const useApi = <T,>(path: string) => useQuery<T>({ queryKey: [path], queryFn: () => api.get<T>(path) });

export function useSend<I, O>(send: (input: I) => Promise<O>, onSuccess?: (out: O) => void) {
  return useMutation<O, unknown, I>({
    mutationFn: send,
    onSuccess: (out) => { void queryClient.invalidateQueries(); onSuccess?.(out); },
  });
}

export function errorText(err: unknown) {
  if (err instanceof ApiClientError) return (err.fields && Object.values(err.fields)[0]?.[0]) ?? err.message;
  return err instanceof TypeError ? 'No connection. Check the internet and try again.' : 'Something went wrong. Try again.';
}

export const homeOf = (role?: string) => (role === 'ADMIN' ? '/admin' : role === 'DOCTOR' ? '/doctor' : role === 'GATE' ? '/gate' : null);

/** How many requests wait for the admin. */
export type Overview = Record<'registrations' | 'visitors' | 'switches' | 'families' | 'payments' | 'messages', number>;
