import { BackButton, Screen, SportexLogo } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';
import { back } from '@/lib/nav';

/** The frame of the sign-up and reset screens: back button and centred logo. */
export function AuthPage({ children, onBack = back, logo = true }: { children: React.ReactNode; onBack?: () => void; logo?: boolean }) {
  return (
    <Screen
      gap={18}
      header={
        <View style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
          {logo ? <SportexLogo width={160} /> : null}
          <View style={{ position: 'absolute', start: 0, top: 0 }}><BackButton onPress={onBack} /></View>
        </View>
      }
    >
      {children}
    </Screen>
  );
}
