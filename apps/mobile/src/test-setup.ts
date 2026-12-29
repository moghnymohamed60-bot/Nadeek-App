import { vi } from 'vitest';

// The helpers are plain functions. Only the native parts around them are left out.
vi.mock('react-native', () => ({ I18nManager: { isRTL: false } }));
vi.mock('@sportex/ui', async () => ({
  ...(await vi.importActual<object>('../../../packages/ui/src/i18n/index')),
  ...(await vi.importActual<object>('../../../packages/ui/src/icons')),
}));
vi.mock('@/store/auth', () => ({ useAuth: Object.assign(() => undefined, { getState: () => ({ user: { id: 'u' } }) }) }));
