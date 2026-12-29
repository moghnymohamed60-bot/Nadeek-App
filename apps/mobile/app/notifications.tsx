import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BackButton, Card, StateView, colors, typography } from '@sportex/ui';
import { api } from '../src/lib/api';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  deepLink: string | null;
  readAt: string | null;
  createdAt: string;
}

export default function NotificationsScreen() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      api.get<{ items: NotificationItem[]; unreadCount: number }>('/notifications'),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.post(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>Notifications</Text>
        <Pressable
          onPress={() => markAll.mutate()}
          hitSlop={8}
          style={styles.markAllBtn}
        >
          <Text style={styles.markAllText}>Read all</Text>
        </Pressable>
      </View>

      {query.isLoading ? (
        <StateView mode="loading" />
      ) : query.isError ? (
        <StateView
          mode="error"
          message="Could not load notifications."
          onRetry={() => query.refetch()}
        />
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <StateView mode="empty" title="No notifications yet" />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {query.data!.items.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => {
                if (!n.readAt) markRead.mutate(n.id);
                if (n.deepLink) router.push(n.deepLink as never);
              }}
            >
              <Card style={!n.readAt ? styles.unreadCard : undefined}>
                <View style={styles.row}>
                  <Text style={styles.itemTitle}>{n.title}</Text>
                  {!n.readAt ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.itemBody}>{n.body}</Text>
              </Card>
            </Pressable>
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
  markAllBtn: { minHeight: 44, justifyContent: 'center' },
  markAllText: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.blue,
  },
  list: { padding: 24, gap: 12 },
  unreadCard: { borderColor: colors.blue, backgroundColor: colors.tint },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemTitle: {
    fontFamily: typography.bold,
    fontSize: 15,
    fontWeight: '700',
    color: colors.navy,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.blue,
  },
  itemBody: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.steel,
  },
});
