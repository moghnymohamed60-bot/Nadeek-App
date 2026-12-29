import { Button, colors, SportexLogo, T, tr } from '@sportex/ui';
import * as LocalAuthentication from 'expo-local-authentication';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { homePath, replace } from '@/lib/nav';
import { useAuth } from '@/store/auth';

let started = false;

/** The splash plays once per start. Later visits only send the person to the right place. */
export default function Splash() {
  const { user, locked, hydrate, unlock, clearAuth } = useAuth();
  const [ready, setReady] = useState(started);
  const logo = useRef(new Animated.Value(started ? 1 : 0)).current;
  const words = useRef(new Animated.Value(started ? 1 : 0)).current;

  useEffect(() => {
    if (started) return;
    const native = Platform.OS !== 'web';
    Animated.sequence([
      Animated.spring(logo, { toValue: 1, friction: 7, useNativeDriver: native }),
      Animated.timing(words, { toValue: 1, duration: 300, useNativeDriver: native }),
    ]).start();
    void Promise.all([hydrate(), new Promise((r) => setTimeout(r, 1300))]).then(() => {
      started = true;
      setReady(true);
    });
  }, [hydrate, logo, words]);

  const ask = useCallback(async () => {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: tr('Log in to Sportex') });
    if (result.success) unlock();
  }, [unlock]);

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      if (locked) void ask();
      // The next screens are only registered after this render, so the move waits for it.
      const move = locked ? undefined : setTimeout(() => replace(user ? homePath() : '/login'), 0);
      return () => clearTimeout(move);
    }, [ready, locked, user, ask]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
      <Animated.View style={{ opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
        <SportexLogo onDark width={290} />
      </Animated.View>
      <Animated.View style={{ opacity: words, marginTop: 6 }}>
        <T v="16S" c="onDarkMuted">{tr('Your club. One loop.')}</T>
      </Animated.View>
      {ready && locked ? (
        <View style={{ position: 'absolute', bottom: 60, left: 30, right: 30, gap: 8 }}>
          <Button label={tr('Unlock')} onPress={ask} />
          <Button label={tr('Log in with your password')} kind="link" onPress={() => void clearAuth()} />
        </View>
      ) : null}
    </View>
  );
}
