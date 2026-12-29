import { Card, Fact, ListCard, Screen, SportexLogo, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { back, go } from '@/lib/nav';

export default function About() {
  return (
    <Screen title={tr('About us')} onBack={back}>
      <Card pad={28} r={24} gap={16} style={{ alignItems: 'center' }}>
        <SportexLogo width={180} />
        <T v="15M" c="steel" center>{tr('Sportex is built in Egypt for sports clubs and academies. Members follow their training, book courts, renew their membership, pay fees and keep up with club news, all from one place.')}</T>
      </Card>
      <ListCard>
        <Fact label={tr('Version')} value="1.0" />
        <Fact label={tr('Made in')} value={tr('Cairo, Egypt')} />
        <Fact label={tr('For')} value={tr('Clubs and academies')} />
        <Tap onPress={() => go('/contact')} label={tr('Contact the club administration')}><Fact label={tr('Contact')} value={<T v="14S" c="ink">{tr('Club administration')}</T>} /></Tap>
      </ListCard>
    </Screen>
  );
}
