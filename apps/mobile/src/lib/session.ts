import { useAuth } from '@/store/auth';
import { api } from './api';

/** Ends the session on the server too. Without a connection the phone still forgets it. */
export async function logOut() {
  const { refreshToken, clearAuth } = useAuth.getState();
  if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => {});
  await clearAuth();
}
