import { Cairo_400Regular, Cairo_500Medium, Cairo_600SemiBold, Cairo_700Bold, useFonts } from '@expo-google-fonts/cairo';
import { colors } from '@sportex/ui';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '@/lib/api';
import { go } from '@/lib/nav';
import { onPushTap, registerPush } from '@/lib/push';
import { useAuth } from '@/store/auth';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [ready, fontError] = useFonts({ Cairo_400Regular, Cairo_500Medium, Cairo_600SemiBold, Cairo_700Bold });
  const user = useAuth((s) => s.user);
  const [restored, setRestored] = useState(false);
  const show = (ready || !!fontError) && restored;

  // The saved session comes first, so that a link opens its own screen and not the log in page.
  useEffect(() => {
    void useAuth.getState().hydrate().finally(() => setRestored(true));
  }, []);

  useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);
  // Data is refreshed when the member comes back to the app.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => sub.remove();
  }, []);
  // One person's data must never be shown to the next person who logs in on this phone.
  useEffect(() => {
    queryClient.clear();
    if (!user?.id) return;
    void registerPush();
    return onPushTap(go);
  }, [user?.id]);

  if (!show) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Protected guard={!user} redirectTo="index">
            <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={user?.role === 'MEMBER'} redirectTo="index">
            <Stack.Screen name="(member)" options={{ animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={user?.role === 'COACH'} redirectTo="index">
            <Stack.Screen name="coach" options={{ animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={!!user} redirectTo="index">
            <Stack.Screen name="(shared)" />
          </Stack.Protected>
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
