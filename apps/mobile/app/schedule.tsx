import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { BackButton, Card, Chip, StateView, colors, typography } from '@sportex/ui';
import { api } from '../src/lib/api';

const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI'] as const;

interface ScheduleItem {
  id: string;
  kind: 'SESSION' | 'MATCH';
  title: string;
  teamName: string;
  startTime: string;
  day: string;
  location: string;
  competition?: string;
  drills: string[];
}

export default function ScheduleScreen() {
  const params = useLocalSearchParams<{ day?: string }>();
  const [selectedDay, setSelectedDay] = useState<string>(
    params.day?.toUpperCase() || 'ALL',
  );

  const query = useQuery({
    queryKey: ['schedule', selectedDay],
    queryFn: () =>
      api.get<{ items: ScheduleItem[] }>(
        selectedDay === 'ALL'
          ? '/members/me/schedule'
          : `/members/me/schedule?day=${selectedDay}`,
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>Schedule</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.daysBar}
      >
        {(['ALL', ...DAYS] as const).map((day) => {
          const active = selectedDay === day;
          return (
            <Pressable
              key={day}
              onPress={() => setSelectedDay(day)}
              style={[styles.dayChip, active && styles.dayChipActive]}
            >
              <Text style={[styles.dayText, active && styles.dayTextActive]}>
                {day}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {query.isLoading ? (
        <StateView mode="loading" />
      ) : query.isError ? (
        <StateView
          mode="error"
          message="Could not load schedule."
          onRetry={() => query.refetch()}
        />
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <StateView
          mode="empty"
          title="No sessions on this day"
          message="Try selecting another day of the week."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {query.data!.items.map((item) => (
            <Card key={item.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Chip
                  label={item.kind === 'MATCH' ? item.competition ?? 'Match' : 'Training'}
                  variant={item.kind === 'MATCH' ? 'lime' : 'blueTint'}
                />
                <Text style={styles.dayLabel}>
                  {item.day} •{' '}
                  {new Date(item.startTime).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </Text>
              </View>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.sub}>
                {item.teamName} • {item.location}
              </Text>
              {item.drills.length > 0 ? (
                <View style={styles.drills}>
                  {item.drills.map((d) => (
                    <Chip key={d} label={d} variant="neutral" />
                  ))}
                </View>
              ) : null}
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
  daysBar: {
    paddingHorizontal: 24,
    paddingVertical: 8,
    gap: 8,
    maxHeight: 56,
  },
  dayChip: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  dayChipActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  dayText: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.steel,
  },
  dayTextActive: {
    color: colors.lime,
  },
  list: { padding: 24, gap: 12 },
  card: { gap: 8 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayLabel: {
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
  sub: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.steel,
  },
  drills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
