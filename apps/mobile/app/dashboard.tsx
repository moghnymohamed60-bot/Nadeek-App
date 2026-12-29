import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { BackButton, Card, Chip, StateView, colors, typography } from '@sportex/ui';
import { api } from '../src/lib/api';

interface DashboardData {
  hasTeam: boolean;
  teamName?: string;
  attendancePercent: number;
  averageRating: number;
  sessionsCount: number;
  recentMatches: Array<{
    id: string;
    opponent: string;
    scoreFor: number | null;
    scoreAgainst: number | null;
    matchDate: string;
  }>;
  coachFeedback: Array<{
    id: string;
    comment: string;
    coachName: string;
    createdAt: string;
  }>;
  upNext: { title: string; startTime: string; location: string } | null;
}

export default function DashboardScreen() {
  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardData>('/members/me/dashboard'),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>My Dashboard</Text>
        <View style={{ width: 44 }} />
      </View>

      {query.isLoading ? (
        <StateView mode="loading" />
      ) : query.isError || !query.data ? (
        <StateView
          mode="error"
          message="Could not load dashboard."
          onRetry={() => query.refetch()}
        />
      ) : !query.data.hasTeam ? (
        <StateView
          mode="empty"
          title="No active team"
          message="Join a sport team to see your player stats and feedback."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Chip label={query.data.teamName ?? 'Team'} variant="lime" />

          <View style={styles.kpiRow}>
            <Card style={styles.kpiCard}>
              <Text style={styles.kpiValue}>{query.data.attendancePercent}%</Text>
              <Text style={styles.kpiLabel}>Attendance</Text>
            </Card>
            <Card style={styles.kpiCard}>
              <Text style={styles.kpiValue}>
                {query.data.averageRating || '—'}
              </Text>
              <Text style={styles.kpiLabel}>Avg Rating</Text>
            </Card>
            <Card style={styles.kpiCard}>
              <Text style={styles.kpiValue}>{query.data.sessionsCount}</Text>
              <Text style={styles.kpiLabel}>Sessions</Text>
            </Card>
          </View>

          {query.data.upNext ? (
            <Card variant="navy">
              <Text style={styles.upNextLabel}>Up next</Text>
              <Text style={styles.upNextTitle}>{query.data.upNext.title}</Text>
              <Text style={styles.upNextSub}>
                {query.data.upNext.location}
              </Text>
            </Card>
          ) : null}

          <Text style={styles.sectionTitle}>Coach feedback</Text>
          {query.data.coachFeedback.length === 0 ? (
            <Card>
              <Text style={styles.muted}>No coach comments yet.</Text>
            </Card>
          ) : (
            query.data.coachFeedback.map((c) => (
              <Card key={c.id}>
                <Text style={styles.comment}>{c.comment}</Text>
                <Text style={styles.muted}>— {c.coachName}</Text>
              </Card>
            ))
          )}

          <Text style={styles.sectionTitle}>Last matches</Text>
          {query.data.recentMatches.length === 0 ? (
            <Card>
              <Text style={styles.muted}>No completed matches yet.</Text>
            </Card>
          ) : (
            query.data.recentMatches.map((m) => (
              <Card key={m.id} style={styles.matchRow}>
                <Text style={styles.matchTeam}>vs {m.opponent}</Text>
                <Text style={styles.matchScore}>
                  {m.scoreFor ?? 0} - {m.scoreAgainst ?? 0}
                </Text>
              </Card>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 20,
    fontWeight: '700',
    color: colors.navy,
  },
  content: { padding: 24, gap: 14 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: { flex: 1, alignItems: 'center', padding: 14 },
  kpiValue: {
    fontFamily: typography.bold,
    fontSize: 22,
    fontWeight: '700',
    color: colors.blue,
  },
  kpiLabel: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.steel,
  },
  upNextLabel: {
    fontFamily: typography.bold,
    fontSize: 12,
    color: colors.lime,
  },
  upNextTitle: {
    fontFamily: typography.bold,
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
    marginTop: 4,
  },
  upNextSub: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.onDarkMuted,
  },
  sectionTitle: {
    fontFamily: typography.bold,
    fontSize: 16,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 6,
  },
  comment: {
    fontFamily: typography.medium,
    fontSize: 14,
    color: colors.navy,
    marginBottom: 4,
  },
  muted: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.steel,
  },
  matchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  matchTeam: {
    fontFamily: typography.semiBold,
    fontSize: 15,
    color: colors.navy,
  },
  matchScore: {
    fontFamily: typography.bold,
    fontSize: 16,
    fontWeight: '700',
    color: colors.blue,
  },
});
