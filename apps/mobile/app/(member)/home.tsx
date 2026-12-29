import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Card, Chip, StateView, colors, typography } from '@sportex/ui';
import { api } from '../../src/lib/api';
import { useAuthStore } from '../../src/store/auth';

interface AnnouncementItem {
  id: string;
  title: string;
  summary: string;
  category: string;
}

interface ScheduleItem {
  id: string;
  kind: 'SESSION' | 'MATCH';
  title: string;
  teamName: string;
  startTime: string;
  location: string;
  drills: string[];
}

export default function MemberHomeScreen() {
  const user = useAuthStore((s) => s.user);
  const [activeSlide, setActiveSlide] = useState(0);

  const newsQuery = useQuery({
    queryKey: ['announcements'],
    queryFn: () => api.get<{ items: AnnouncementItem[] }>('/announcements'),
  });

  const scheduleQuery = useQuery({
    queryKey: ['schedule'],
    queryFn: () => api.get<{ items: ScheduleItem[] }>('/members/me/schedule'),
  });

  const initials = (user?.fullName ?? 'SP')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const firstName = (user?.fullName ?? 'Member').split(' ')[0];
  const news = newsQuery.data?.items ?? [];
  const schedule = scheduleQuery.data?.items ?? [];
  const nextTraining = schedule.find((s) => s.kind === 'SESSION');

  if (newsQuery.isLoading && scheduleQuery.isLoading) {
    return <StateView mode="loading" />;
  }

  if (newsQuery.isError) {
    return (
      <StateView
        mode="error"
        message="Could not load club updates."
        onRetry={() => {
          newsQuery.refetch();
          scheduleQuery.refetch();
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topPanel}>
          <View style={styles.header}>
            <Pressable
              onPress={() => router.push('/(member)/profile')}
              style={styles.avatar}
              accessibilityLabel="Open profile"
            >
              <Text style={styles.avatarText}>{initials}</Text>
            </Pressable>
            <View style={styles.greetingWrap}>
              <Text style={styles.greeting}>Hi, {firstName}</Text>
              <Chip
                label={`ID ${user?.membershipNo ?? '—'}  •  ${user?.memberType ?? 'MAIN'}`}
                variant="limeTint"
              />
            </View>
            <Pressable
              onPress={() => router.push('/notifications')}
              style={styles.bellButton}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
            >
              <Text style={styles.bellIcon}>🔔</Text>
            </Pressable>
          </View>

          {news.length > 0 ? (
            <View style={styles.carouselWrap}>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.round(
                    e.nativeEvent.contentOffset.x / 330,
                  );
                  setActiveSlide(idx);
                }}
              >
                {news.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => router.push(`/announcements/${item.id}`)}
                    style={styles.storyCard}
                  >
                    <Chip label={item.category} variant="lime" />
                    <Text style={styles.storyTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.storySummary} numberOfLines={1}>
                      {item.summary}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.dots}>
                {news.map((n, i) => (
                  <View
                    key={n.id}
                    style={[
                      styles.dot,
                      i === activeSlide && styles.dotActive,
                    ]}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.quickRow}>
            {[
              { label: 'Book a court', icon: '🎾', route: '/book' },
              { label: 'Join sport', icon: '⚽', route: '/register' },
              { label: 'Invite', icon: '🪪', route: '/visitors' },
              { label: 'Schedule', icon: '📅', route: '/schedule' },
            ].map((q) => (
              <Pressable
                key={q.label}
                onPress={() => router.push(q.route as never)}
                style={styles.quickItem}
                accessibilityRole="button"
                accessibilityLabel={q.label}
              >
                <View style={styles.quickIcon}>
                  <Text style={styles.quickEmoji}>{q.icon}</Text>
                </View>
                <Text style={styles.quickLabel}>{q.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Today’s schedule</Text>
            <Pressable onPress={() => router.push('/schedule')}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>

          {schedule.length === 0 ? (
            <Card>
              <Text style={styles.muted}>No sessions or matches scheduled.</Text>
            </Card>
          ) : (
            schedule.slice(0, 3).map((item) => (
              <Card key={item.id} style={styles.scheduleCard}>
                <View style={styles.scheduleTop}>
                  <Chip
                    label={item.kind === 'MATCH' ? 'Match' : 'Training'}
                    variant={item.kind === 'MATCH' ? 'lime' : 'blueTint'}
                  />
                  <Text style={styles.timeText}>
                    {new Date(item.startTime).toLocaleDateString('en-GB', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </Text>
                </View>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.muted}>
                  {item.teamName}  •  {item.location}
                </Text>
              </Card>
            ))
          )}
        </View>

        {nextTraining ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Today’s training</Text>
            <Card variant="navy">
              <Text style={styles.trainingTitle}>{nextTraining.title}</Text>
              <Text style={styles.trainingSub}>{nextTraining.location}</Text>
              <View style={styles.drillsRow}>
                {nextTraining.drills.map((d) => (
                  <Chip key={d} label={d} variant="lime" />
                ))}
              </View>
            </Card>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  scroll: { backgroundColor: colors.bg, paddingBottom: 32, gap: 20 },
  topPanel: {
    backgroundColor: colors.white,
    borderBottomStartRadius: 28,
    borderBottomEndRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 22,
    gap: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.blue,
    borderWidth: 2,
    borderColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: typography.bold,
    fontSize: 16,
    fontWeight: '700',
    color: colors.white,
  },
  greetingWrap: { flex: 1, gap: 4 },
  greeting: {
    fontFamily: typography.bold,
    fontSize: 22,
    fontWeight: '700',
    color: colors.navy,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellIcon: { fontSize: 18 },
  carouselWrap: { gap: 10 },
  storyCard: {
    width: 330,
    height: 164,
    marginEnd: 12,
    borderRadius: 20,
    backgroundColor: colors.navy,
    padding: 18,
    justifyContent: 'flex-end',
    gap: 6,
  },
  storyTitle: {
    fontFamily: typography.bold,
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
  storySummary: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.onDarkMuted,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(16,24,45,0.2)',
  },
  dotActive: { width: 20, backgroundColor: colors.navy },
  quickRow: { flexDirection: 'row', gap: 10 },
  quickItem: { flex: 1, alignItems: 'center', gap: 8 },
  quickIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickEmoji: { fontSize: 22 },
  quickLabel: {
    fontFamily: typography.semiBold,
    fontSize: 12,
    color: colors.navy,
    textAlign: 'center',
  },
  section: { paddingHorizontal: 24, gap: 10 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: typography.bold,
    fontSize: 17,
    fontWeight: '700',
    color: colors.navy,
  },
  seeAll: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.blue,
  },
  scheduleCard: { gap: 6 },
  scheduleTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeText: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.steel,
  },
  itemTitle: {
    fontFamily: typography.bold,
    fontSize: 16,
    fontWeight: '700',
    color: colors.navy,
  },
  muted: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.steel,
  },
  trainingTitle: {
    fontFamily: typography.bold,
    fontSize: 17,
    fontWeight: '700',
    color: colors.white,
  },
  trainingSub: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.onDarkMuted,
    marginBottom: 10,
  },
  drillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
