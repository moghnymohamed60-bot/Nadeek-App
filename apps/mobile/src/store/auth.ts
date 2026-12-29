import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { AuthTokensResponse, AuthUser } from '@sportex/shared';

const ACCESS_KEY = 'sportex_access_token';
const REFRESH_KEY = 'sportex_refresh_token';
const USER_KEY = 'sportex_user';

interface AuthState {
  hydrated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  hydrate: () => Promise<AuthUser | null>;
  setAuth: (tokens: AuthTokensResponse) => Promise<void>;
  clearAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  hydrated: false,
  accessToken: null,
  refreshToken: null,
  user: null,

  hydrate: async () => {
    try {
      const [accessToken, refreshToken, userRaw] = await Promise.all([
        SecureStore.getItemAsync(ACCESS_KEY),
        SecureStore.getItemAsync(REFRESH_KEY),
        SecureStore.getItemAsync(USER_KEY),
      ]);
      const user = userRaw ? (JSON.parse(userRaw) as AuthUser) : null;
      set({ hydrated: true, accessToken, refreshToken, user });
      return user;
    } catch {
      set({ hydrated: true, accessToken: null, refreshToken: null, user: null });
      return null;
    }
  },

  setAuth: async (tokens: AuthTokensResponse) => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, tokens.accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(tokens.user)),
    ]);
    set({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: tokens.user,
    });
  },

  clearAuth: async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);
    set({ accessToken: null, refreshToken: null, user: null });
  },
}));
