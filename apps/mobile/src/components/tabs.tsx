import { colors, TabBar, TabItem } from '@sportex/ui';
import { router, Tabs, usePathname, Href } from 'expo-router';
import React from 'react';

/** The bottom tabs. Members and coaches get different ones. */
export function AppTabs({ base, items }: { base: string; items: TabItem[] }) {
  const path = usePathname();
  const active = items.find((i) => path.endsWith(`/${i.key}`))?.key ?? items[0]!.key;
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={() => <TabBar items={items} active={active} onSelect={(key) => router.navigate(`${base}/${key}` as Href)} />}
    >
      {items.map((i) => <Tabs.Screen key={i.key} name={i.key} />)}
    </Tabs>
  );
}
