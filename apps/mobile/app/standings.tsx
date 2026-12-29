import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { BackButton, Card, Chip, StateView, colors, typography } from '@sportex/ui';
import { api } from '../src/lib/api';

interface StandingsResponse {
  competition: string;
  standings: Array<{
    id: string;
    teamName: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    points: number;
  }>;
  results: Array<{
    id: string;
    opponent: string;
    scoreFor: number | null;
    scoreAgainst: number | null;
    status: string;
    matchDate: string;
  }>;
  scorers: Array<{
    id: string;
    playerName: string;
    goals: number;
    assists: number;
  }>;
}

export default function StandingsScreen() {
  const query = useQuery({
    queryKey: ['standings'],
    queryFn: () => api.get<StandingsResponse>('/members/me/standings'),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>Standings & Results</Text>
        <View style={{ width: 44 }} />
      </View>

      {query.isLoading ? (
        <StateView mode="loading" />
      ) : query.isError || !query.data ? (
        <StateView
          mode="error"
          message="Could not load standings."
          onRetry={() => query.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Chip label={query.data.competition} variant="lime" />

          <Card style={styles.tableCard}>
            <View style={styles.tableHead}>
              <Text style={[styles.th, { flex: 1 }]}>Team</Text>
              <Text style={styles.thNum}>P</Text>
              <Text style={styles.thNum}>W</Text>
              <Text style={styles.thNum}>GD</Text>
              <Text style={styles.thNum}>Pts</Text>
            </View>
            {query.data.standings.map((row, idx) => (
              <View key={row.id} style={styles.tableRow}>
                <Text style={[styles.td, { flex: 1 }]} numberOfLines={1}>
                  {idx + 1}. {row.teamName}
                </Text>
                <Text style={styles.tdNum}>{row.played}</Text>
                <Text style={styles.tdNum}>{row.won}</Text>
                <Text style={styles.tdNum}>{row.goalsFor - row.goalsAgainst}</Text>
                <Text style={[styles.tdNum, styles.pts]}>{row.points}</Text>
              </View>
            ))}
          </Card>

          <Text style={styles.sectionTitle}>Fixtures & Results</Text>
          {query.data.results.map((m) => (
            <Card key={m.id} style={styles.matchRow}>
              <View>
                <Text style={styles.matchTeam}>vs {m.opponent}</Text>
                <Text style={styles.muted}>
                  {new Date(m.matchDate).toLocaleDateString('en-GB', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}
                </Text>
              </View>
              <Chip
                label={
                  m.status === 'COMPLETED'
                    ? `${m.scoreFor ?? 0} - ${m.scoreAgainst ?? 0}`
                    : 'Scheduled'
                }
                variant={m.status === 'COMPLETED' ? 'blueTint' : 'limeTint'}
              />
            </Card>
          ))}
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
  tableCard: { gap: 10 },
  tableHead: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 8,
  },
  th: { fontFamily: typography.bold, fontSize: 12, color: colors.steel },
  thNum: {
    width: 34,
    textAlign: 'right',
    fontFamily: typography.bold,
    fontSize: 12,
    color: colors.steel,
  },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  td: { fontFamily: typography.semiBold, fontSize: 14, color: colors.navy },
  tdNum: {
    width: 34,
    textAlign: 'right',
    fontFamily: typography.medium,
    fontSize: 14,
    color: colors.steel,
  },
  pts: { fontFamily: typography.bold, color: colors.blue },
  sectionTitle: {
    fontFamily: typography.bold,
    fontSize: 16,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 6,
  },
  matchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  matchTeam: { fontFamily: typography.bold, fontSize: 15, color: colors.navy },
  muted: { fontFamily: typography.medium, fontSize: 12, color: colors.steel },
});
