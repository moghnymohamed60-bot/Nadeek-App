import { createApiClient } from '@sportex/shared';
import { useAuthStore } from '../store/auth';

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

export const api = createApiClient({
  baseUrl: API_URL,
  getAccessToken: () => useAuthStore.getState().accessToken,
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  onTokensUpdated: (tokens) => useAuthStore.getState().setAuth(tokens),
  onAuthFailure: () => useAuthStore.getState().clearAuth(),
});
