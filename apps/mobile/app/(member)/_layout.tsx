import React from 'react';
import { Text } from 'react-native';
import { Tabs, router, usePathname } from 'expo-router';
import { TabBar, colors, t } from '@sportex/ui';

export default function MemberTabLayout() {
  const strings = t();
  const pathname = usePathname();
  const activeKey = pathname.includes('services')
    ? 'services'
    : pathname.includes('payments')
      ? 'payments'
      : pathname.includes('profile')
        ? 'profile'
        : 'home';

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={() => (
        <TabBar
          activeKey={activeKey}
          onSelect={(key) => router.replace(`/(member)/${key}` as never)}
          items={[
            {
              key: 'home',
              label: strings.tabs.home,
              icon: (active) => (
                <Text style={{ fontSize: 16, color: active ? colors.ink : colors.steel }}>
                  ⌂
                </Text>
              ),
            },
            {
              key: 'services',
              label: strings.tabs.services,
              icon: (active) => (
                <Text style={{ fontSize: 16, color: active ? colors.ink : colors.steel }}>
                  ▦
                </Text>
              ),
            },
            {
              key: 'payments',
              label: strings.tabs.payments,
              icon: (active) => (
                <Text style={{ fontSize: 16, color: active ? colors.ink : colors.steel }}>
                  ▤
                </Text>
              ),
            },
            {
              key: 'profile',
              label: strings.tabs.profile,
              icon: (active) => (
                <Text style={{ fontSize: 16, color: active ? colors.ink : colors.steel }}>
                  ●
                </Text>
              ),
            },
          ]}
        />
      )}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="services" />
      <Tabs.Screen name="payments" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
