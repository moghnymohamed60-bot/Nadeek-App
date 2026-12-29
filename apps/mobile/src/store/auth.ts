import { AuthTokensResponse, AuthUser } from '@sportex/shared';
import { create } from 'zustand';
import { storage } from './storage';

const ACCESS = 'sportex_access_token';
const REFRESH = 'sportex_refresh_token';
const USER = 'sportex_user';
const BIOMETRIC = 'sportex_biometric';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  /** The phone asks for Face ID or the fingerprint before it opens the saved session. */
  biometric: boolean;
  hydrate: () => Promise<void>;
  unlock: () => void;
  setAuth: (tokens: AuthTokensResponse) => Promise<void>;
  setBiometric: (on: boolean) => Promise<void>;
  clearAuth: () => Promise<void>;
  /** A saved session that waits for Face ID. */
  locked: { accessToken: string; refreshToken: string; user: AuthUser } | null;
}

export const useAuth = create<AuthState>((set, get) => ({
  accessToken: null,
  refreshToken: null,
  user: null,
  biometric: false,
  locked: null,

  hydrate: async () => {
    try {
      const [accessToken, refreshToken, user, biometric] = await Promise.all(
        [ACCESS, REFRESH, USER, BIOMETRIC].map(storage.get),
      );
      if (!accessToken || !refreshToken || !user) return;
      const session = { accessToken, refreshToken, user: JSON.parse(user) as AuthUser };
      if (biometric) set({ biometric: true, locked: session });
      else set(session);
    } catch {
      await get().clearAuth();
    }
  },

  unlock: () => {
    const { locked } = get();
    if (locked) set({ ...locked, locked: null });
  },

  setAuth: async (tokens) => {
    await Promise.all([
      storage.set(ACCESS, tokens.accessToken),
      storage.set(REFRESH, tokens.refreshToken),
      storage.set(USER, JSON.stringify(tokens.user)),
    ]);
    set({ ...tokens, locked: null });
  },

  setBiometric: async (on) => {
    if (on) await storage.set(BIOMETRIC, '1');
    else await storage.remove(BIOMETRIC);
    set({ biometric: on });
  },

  clearAuth: async () => {
    set({ accessToken: null, refreshToken: null, user: null, locked: null, biometric: false });
    await Promise.all([ACCESS, REFRESH, USER, BIOMETRIC].map(storage.remove)).catch(() => {});
  },
}));
