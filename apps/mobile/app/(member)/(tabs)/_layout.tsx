import { tr } from '@sportex/ui';
import React from 'react';
import { AppTabs } from '@/components/tabs';

export default function MemberTabs() {
  return (
    <AppTabs
      base=""
      items={[
        { key: 'home', label: tr('Home'), icon: 'home' },
        { key: 'services', label: tr('Services'), icon: 'services' },
        { key: 'payments', label: tr('Payments'), icon: 'payments' },
        { key: 'profile', label: tr('My profile'), icon: 'profile' },
      ]}
    />
  );
}
