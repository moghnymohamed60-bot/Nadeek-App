import { tr } from '@sportex/ui';
import React from 'react';
import { AppTabs } from '@/components/tabs';

export default function CoachTabs() {
  return (
    <AppTabs
      base="/coach"
      items={[
        { key: 'home', label: tr('Home'), icon: 'home' },
        { key: 'plan', label: tr('Plan'), icon: 'calendar' },
        { key: 'players', label: tr('Players'), icon: 'family' },
        { key: 'results', label: tr('Results'), icon: 'trophy' },
      ]}
    />
  );
}
