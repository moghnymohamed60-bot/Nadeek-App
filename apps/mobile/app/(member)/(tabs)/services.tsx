import { Card, Icon, IconName, ListCard, ListRow, Row, Section, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { firstName, fmtDate, joinNames, monthShort } from '@/lib/format';
import { go } from '@/lib/nav';
import type { HomeView, List, Trip } from '@/types';

export default function Services() {
  const home = useApi<HomeView>('/members/me/home');
  const trips = useApi<List<Trip>>('/trips');
  const count = trips.data?.items.length;
  const months = [...new Set(trips.data?.items.map((t) => t.startDate.slice(0, 7)))];

  const tile = (icon: IconName, title: string, sub: string, href: string, bg: 'blue' | 'navy') => (
    <Tap onPress={() => go(href)} label={`${title}, ${sub}`} style={{ flex: 1 }}>
      <Card bg={bg} pad={16} gap={22}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} c="white" /></View>
        <View>
          <T v="17B" c="onDark">{title}</T>
          <T v="12M" c={bg === 'blue' ? 'white' : 'onDarkMuted'}>{sub}</T>
        </View>
      </Card>
    </Tap>
  );
  return (
    <Page q={home} noBack big title={tr('Services')} subtitle={tr('Everything the club offers, in one place')}>
      {({ profile, newsThisWeek }) => (
        <>
          <Row gap={10} align="stretch">
            {tile('calendar', tr('Book a court'), tr('Padel and football'), '/book', 'blue')}
            {tile('trip', tr('Book a trip'), count === undefined ? tr('Club trips') : count ? tr('{n} club trips in {month}', { n: count, month: months.map(monthShort).join(', ') }) : tr('No trips planned'), '/trips', 'navy')}
          </Row>
          <Section title={tr('Training')}>
            <ListCard>
              <ListRow icon="basketball" title={tr('Join a sport')} subtitle={tr('Teams and academies for your age')} onPress={() => go('/register')} />
              <ListRow icon="calendar" title={tr('My schedule')} subtitle={tr('This week’s court and gym sessions')} onPress={() => go('/schedule')} />
              <ListRow icon="dashboard" title={tr('My dashboard')} subtitle={tr('Stats, sessions and match ratings')} onPress={() => go('/dashboard')} />
              <ListRow icon="recovery" title={tr('My recovery')} subtitle={tr('Your doctor’s plan and check-ups')} onPress={() => go('/recovery')} />
            </ListCard>
          </Section>
          <Section title={tr('Membership and family')}>
            <ListCard>
              <ListRow icon="renew" title={tr('Renew membership')} subtitle={profile.membership ? tr('Valid until {day}', { day: fmtDate(profile.membership.endDate) }) : tr('No active membership')} onPress={() => go('/membership/renew')} />
              <ListRow icon="family" title={tr('Family membership')} subtitle={profile.family.length ? joinNames(profile.family.map((f) => firstName(f.fullName))) : tr('Add your family members')} onPress={() => go('/family')} />
              <ListRow icon="visitor" title={tr('Visitor pass')} subtitle={tr('Invite a guest with a QR pass')} onPress={() => go('/visitors')} />
            </ListCard>
          </Section>
          <Section title={tr('Club')}>
            <ListCard>
              <ListRow icon="news" title={tr('News and announcements')} subtitle={newsThisWeek === 1 ? tr('1 new story this week') : newsThisWeek ? tr('{n} new stories this week', { n: newsThisWeek }) : tr('All club stories')} onPress={() => go('/announcements')} />
            </ListCard>
          </Section>
        </>
      )}
    </Page>
  );
}
