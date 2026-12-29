import { create } from 'zustand';
import { useAuth } from '@/store/auth';

/** A coach with several teams works on one at a time. The choice belongs to the logged-in coach. */
const useChoice = create<{ userId?: string; teamId?: string }>(() => ({}));

export const chooseTeam = (teamId: string) => useChoice.setState({ userId: useAuth.getState().user?.id, teamId });

/** Adds the chosen team to an address. Without a choice the API uses the coach's first team. */
export const withTeam = (path: string, teamId?: string) => (teamId ? `${path}${path.includes('?') ? '&' : '?'}teamId=${teamId}` : path);

export function useTeamPath() {
  const user = useAuth((s) => s.user?.id);
  const choice = useChoice();
  const teamId = choice.userId === user ? choice.teamId : undefined;
  return (path: string) => withTeam(path, teamId);
}

/** "in 45 min", "in 3 h", or null when the day says more. */
export function startsIn(start: string, now = Date.now()) {
  const min = Math.ceil((new Date(start).getTime() - now) / 60_000);
  return min <= 0 ? { unit: 'now' as const, n: 0 } : min < 60 ? { unit: 'min' as const, n: min } : min < 12 * 60 ? { unit: 'h' as const, n: Math.round(min / 60) } : null;
}

/** Digits only, so that a stat is always a whole number from 0 to 200. */
export const toCount = (text: string) => Math.min(200, Number(text.replace(/\D/g, '').slice(0, 3) || 0));
