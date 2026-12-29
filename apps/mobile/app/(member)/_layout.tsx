import { colors } from '@sportex/ui';
import { Stack } from 'expo-router';
import React from 'react';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function MemberLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
