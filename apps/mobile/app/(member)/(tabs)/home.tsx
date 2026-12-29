import { Badge, Card, colors, Divider, Icon, IconName, IconTile, ListCard, MoreLink, Row, StateView, T, Tap, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { ImageBackground, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fade } from '@/components/fade';
import { Load } from '@/components/page';
import { Photo } from '@/components/photo';
import { SessionCard } from '@/components/session';
import { useApi } from '@/lib/api';
import { ago, dayName, dayParts, dots, firstName, fmtShort, fmtTime } from '@/lib/format';
import { picture } from '@/lib/images';
import { go } from '@/lib/nav';
import type { HomeView, SessionItem, Story } from '@/types';

const QUICK: { icon: IconName; label: string; href: string; bg: 'tint' | 'limeTint' | 'amberTint' | 'greyTint'; c: 'ink' | 'limeDark' | 'amber' | 'navy' }[] = [
  { icon: 'calendar', label: 'Book a court', href: '/book', bg: 'tint', c: 'ink' },
  { icon: 'basketball', label: 'Join a sport', href: '/register', bg: 'limeTint', c: 'limeDark' },
  { icon: 'visitor', label: 'Visitor pass', href: '/visitors', bg: 'amberTint', c: 'amber' },
  { icon: 'membership', label: 'Membership', href: '/membership', bg: 'greyTint', c: 'navy' },
];

function News({ stories }: { stories: Story[] }) {
  const width = Math.min(useWindowDimensions().width, 560) - 48;
  const [at, setAt] = useState(0);
  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={width + 12} decelerationRate="fast" contentContainerStyle={{ gap: 12 }}
        scrollEventThrottle={64} onScroll={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / (width + 12)))}>
        {stories.map((s) => (
          <Tap key={s.id} onPress={() => go(`/announcements/${s.id}`)} label={`${s.category}: ${s.title}`} style={{ width, height: 180, borderRadius: 20, overflow: 'hidden' }}>
            <ImageBackground source={picture(s.imageUrl)} resizeMode="cover" imageStyle={{ width: '100%', height: '100%' }} style={{ flex: 1, justifyContent: 'flex-end' }}>
              <Fade />
              <View style={{ padding: 18, gap: 6 }}>
                <Badge label={s.category} bg="lime" c="navy" />
                <T v="19B" c="white" numberOfLines={2} style={{ lineHeight: 25 }}>{s.title}</T>
              </View>
            </ImageBackground>
          </Tap>
        ))}
      </ScrollView>
      <Row gap={6} style={{ justifyContent: 'center' }}>
        {stories.map((s, i) => <View key={s.id} style={{ width: i === at ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === at ? colors.navy : colors.bar }} />)}
      </Row>
    </View>
  );
}

function nextLine(items: SessionItem[], today: string) {
  if (!items.length) return tr('Nothing else is planned this week');
  const [a, b] = items;
  const kind = (s: SessionItem) => (s.kind === 'GYM' ? tr('gym') : s.kind === 'MATCH' ? tr('match') : s.kind === 'REST' ? tr('rest day') : tr('court'));
  const part = (s: SessionItem) => (s.kind === 'REST' ? kind(s) : `${kind(s)} ${fmtTime(s.startTime)}`);
  const day = dayName(a!.day, today);
  return b ? tr('{day}: {first}, then {second}', { day, first: part(a!), second: part(b) }) : tr('{day}: {first}', { day, first: part(a!) });
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const q = useApi<HomeView>('/members/me/home');
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: 28, gap: 28 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => void q.refetch()} tintColor={colors.blue} />}
    >
      <Load q={q}>
        {(d) => {
          const p = d.profile;
          const day = dayParts(d.nextDay ?? d.today);
          return (
            <>
              <View style={{ backgroundColor: colors.white, borderBottomStartRadius: 24, borderBottomEndRadius: 24, paddingTop: Math.max(insets.top, 16) + 4, paddingHorizontal: 24, paddingBottom: 24, gap: 16 }}>
                <Row>
                  <Tap onPress={() => go('/profile')} label={tr('My profile')}>
                    <Photo name={p.fullName} memberId={p.id} has={p.hasPhoto} size={48} bg="blue" c="white" ring />
                  </Tap>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="22B" accessibilityRole="header">{tr('Hi, {name}', { name: firstName(p.fullName) })}</T>
                    <Badge label={dots(tr('ID {no}', { no: p.membershipNo }), p.teams[0]?.teamName)} bg="limeTint" c="limeDark" />
                  </View>
                  <Tap onPress={() => go('/notifications')} label={p.unread ? tr('Notifications, {n} unread', { n: p.unread }) : tr('Notifications')} testID="bell"
                    style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="bell" size={22} c="white" />
                    {p.unread ? <View style={{ position: 'absolute', top: 8, end: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.lime, borderWidth: 2, borderColor: colors.navy }} /> : null}
                  </Tap>
                </Row>
                {d.news.length ? <News stories={d.news} /> : null}
                <Row gap={10} align="flex-start">
                  {QUICK.map((x) => (
                    <Tap key={x.href} onPress={() => go(x.href)} label={tr(x.label)} style={{ flex: 1, alignItems: 'center', gap: 8 }} testID={`quick-${x.icon}`}>
                      <IconTile name={x.icon} size={64} r={18} icon={26} bg={x.bg} c={x.c} />
                      <T v="12S" center>{tr(x.label)}</T>
                    </Tap>
                  ))}
                </Row>
              </View>

              <View style={{ paddingHorizontal: 24, gap: 28 }}>
                {d.announcement ? (
                  <View style={{ gap: 12 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T v="20B" accessibilityRole="header">{tr('Announcements')}</T>
                      <MoreLink label={tr('View all')} onPress={() => go('/announcements')} />
                    </Row>
                    <Card pad={18} gap={12}>
                      <Row>
                        <IconTile name="logoSymbol" size={44} r={22} icon={26} bg="navy" c="onDark" />
                        <View>
                          <Row gap={6}><T v="15B">{d.announcement.category}</T><Icon name="verified" size={16} c="blue" /></Row>
                          <T v="12M" c="steel">{ago(d.announcement.publishedAt)}</T>
                        </View>
                      </Row>
                      <T v="15M" numberOfLines={5}>{d.announcement.body}</T>
                      <Divider />
                      <Row style={{ justifyContent: 'space-between' }}>
                        <T v="12S" c="steel" flex>{d.announcement.title}</T>
                        <MoreLink label={tr('Read more')} onPress={() => go(`/announcements/${d.announcement!.id}`)} />
                      </Row>
                    </Card>
                  </View>
                ) : null}

                <View style={{ gap: 12 }}>
                  <Row gap={8}>
                    <Row gap={8} align="baseline" style={{ flex: 1 }}>
                      <T v="20B" accessibilityRole="header">{day.weekday}</T>
                      <T v="15S" c="steel">{fmtShort(d.nextDay ?? d.today)}</T>
                    </Row>
                    <MoreLink label={tr('My schedule')} onPress={() => go('/schedule')} />
                  </Row>
                  {d.sessions.length ? (
                    d.sessions.map((s, i) => (
                      <SessionCard key={s.id} s={s} onPress={() => go(`/schedule?day=${s.day}`)} next={i === d.sessions.length - 1 ? nextLine(d.following, d.today) : undefined} />
                    ))
                  ) : (
                    <Card>
                      <StateView mode="empty" icon="calendar" title={p.teams.length ? tr('No training planned') : tr('You are not in a team yet')} message={p.teams.length ? tr('Your coach has not added sessions yet.') : tr('Join a sport to see your training here.')} action={p.teams.length ? undefined : tr('Join a sport')} onAction={() => go('/register')} />
                    </Card>
                  )}
                </View>

                {d.events.length ? (
                  <View style={{ gap: 12 }}>
                    <T v="20B" accessibilityRole="header">{tr('Upcoming events')}</T>
                    <ListCard>
                      {d.events.map((e) => {
                        const x = dayParts(e.day);
                        return (
                          <Tap key={e.id} onPress={() => go(`/announcements/${e.id}`)} label={e.title}>
                            <Row gap={14} style={{ paddingVertical: 12 }}>
                              <View style={{ width: 48, height: 52, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                                <T v="11S" c="steel" style={{ lineHeight: 16 }}>{x.monthShort}</T>
                                <T v="18B" style={{ lineHeight: 24 }}>{x.date}</T>
                              </View>
                              <View style={{ flex: 1 }}>
                                <T v="15S">{e.title}</T>
                                <T v="12M" c="steel">{dots(e.place, [x.weekdayShort, e.time].filter(Boolean).join(', '))}</T>
                              </View>
                              <Icon name="chevronSmall" size={18} c="steel" />
                            </Row>
                          </Tap>
                        );
                      })}
                    </ListCard>
                  </View>
                ) : null}
              </View>
            </>
          );
        }}
      </Load>
    </ScrollView>
  );
}
