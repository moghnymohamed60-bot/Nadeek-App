import { colors } from '@sportex/ui';
import { Stack } from 'expo-router';
import React from 'react';

export const unstable_settings = { anchor: '(tabs)' };

export default function CoachLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
