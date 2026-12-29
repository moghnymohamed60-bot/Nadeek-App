import { Href, router } from 'expo-router';
import { useAuth } from '@/store/auth';

export const go = (href: string) => router.push(href as Href);
export const replace = (href: string) => router.replace(href as Href);
export const homePath = () => (useAuth.getState().user?.role === 'COACH' ? '/coach/home' : '/home');

/** Back, or home when the screen was opened from a link and there is nothing behind it. */
export function back() {
  if (router.canGoBack()) router.back();
  else replace(homePath());
}

/** Leaves a finished flow: closes its screens, so that back never returns into it, and opens the next one. */
export function finish(href: string) {
  if (router.canDismiss()) router.dismissAll();
  router.navigate(href as Href);
}
