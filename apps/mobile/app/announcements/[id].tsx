import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { BackButton, Chip, StateView, colors, typography } from '@sportex/ui';
import { api } from '../../src/lib/api';

interface AnnouncementDetail {
  id: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  publishedAt: string;
}

export default function AnnouncementDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({
    queryKey: ['announcement', id],
    queryFn: () => api.get<AnnouncementDetail>(`/announcements/${id}`),
    enabled: Boolean(id),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.headerTitle}>Announcement</Text>
        <View style={{ width: 44 }} />
      </View>

      {query.isLoading ? (
        <StateView mode="loading" />
      ) : query.isError || !query.data ? (
        <StateView
          mode="error"
          message="Could not load announcement."
          onRetry={() => query.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Chip label={query.data.category} variant="lime" />
          <Text style={styles.title}>{query.data.title}</Text>
          <Text style={styles.date}>
            {new Date(query.data.publishedAt).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </Text>
          <Text style={styles.body}>{query.data.body}</Text>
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
  headerTitle: {
    fontFamily: typography.bold,
    fontSize: 18,
    fontWeight: '700',
    color: colors.navy,
  },
  content: { padding: 24, gap: 12 },
  title: {
    fontFamily: typography.bold,
    fontSize: 24,
    fontWeight: '700',
    color: colors.navy,
  },
  date: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.steel,
  },
  body: {
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 24,
    color: colors.navy,
    marginTop: 8,
  },
});
