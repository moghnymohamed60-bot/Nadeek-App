import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SportexLogo, colors } from '@sportex/ui';
import { useAuthStore } from '../src/store/auth';

export default function SplashRoute() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const leftDiamond = useRef(new Animated.Value(-48)).current;
  const rightDiamond = useRef(new Animated.Value(48)).current;
  const revealOpacity = useRef(new Animated.Value(0)).current;
  const burstScale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    let cancelled = false;

    Animated.sequence([
      Animated.parallel([
        Animated.timing(leftDiamond, {
          toValue: 0,
          duration: 380,
          useNativeDriver: true,
        }),
        Animated.timing(rightDiamond, {
          toValue: 0,
          duration: 380,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.spring(burstScale, {
          toValue: 1,
          friction: 6,
          useNativeDriver: true,
        }),
        Animated.timing(revealOpacity, {
          toValue: 1,
          duration: 360,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    (async () => {
      const [user] = await Promise.all([
        hydrate(),
        new Promise((r) => setTimeout(r, 950)),
      ]);
      if (cancelled) return;
      if (!user) {
        router.replace('/(auth)/login');
      } else if (user.role === 'COACH') {
        router.replace('/(coach)/home');
      } else {
        router.replace('/(member)/home');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [burstScale, hydrate, leftDiamond, revealOpacity, rightDiamond]);

  return (
    <View style={styles.container}>
      <View style={styles.diamondsRow}>
        <Animated.View
          style={[
            styles.diamond,
            { backgroundColor: colors.blue, transform: [{ translateX: leftDiamond }, { rotate: '45deg' }] },
          ]}
        />
        <Animated.View
          style={[
            styles.diamond,
            { backgroundColor: colors.lime, transform: [{ translateX: rightDiamond }, { rotate: '45deg' }] },
          ]}
        />
      </View>
      <Animated.View
        style={{
          opacity: revealOpacity,
          transform: [{ scale: burstScale }],
          marginTop: 24,
        }}
      >
        <SportexLogo variant="onDark" showTagline size="lg" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diamondsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  diamond: {
    width: 18,
    height: 18,
    borderRadius: 4,
  },
});
