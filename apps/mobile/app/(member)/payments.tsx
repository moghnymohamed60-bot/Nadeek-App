import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Card, Chip, StateView, colors, typography } from '@sportex/ui';
import { api } from '../../src/lib/api';

interface PaymentItem {
  id: string;
  purpose: 'BOOKING' | 'RENEWAL' | 'TRIP';
  amountEgp: number;
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
  createdAt: string;
}

export default function PaymentsScreen() {
  const query = useQuery({
    queryKey: ['payments'],
    queryFn: () => api.get<{ items: PaymentItem[] }>('/payments'),
  });

  if (query.isLoading) return <StateView mode="loading" />;
  if (query.isError) {
    return (
      <StateView
        mode="error"
        message="Unable to load payments."
        onRetry={() => query.refetch()}
      />
    );
  }

  const items = query.data?.items ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Payments</Text>
        <Text style={styles.subtitle}>
          Your receipts, bookings, and membership renewals
        </Text>

        {items.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>No payments recorded yet.</Text>
          </Card>
        ) : (
          items.map((p) => (
            <Card key={p.id} style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.purpose}>{p.purpose}</Text>
                <Chip
                  label={p.status}
                  variant={
                    p.status === 'SUCCEEDED'
                      ? 'limeTint'
                      : p.status === 'FAILED'
                        ? 'redTint'
                        : 'blueTint'
                  }
                />
              </View>
              <Text style={styles.amount}>{p.amountEgp} EGP</Text>
              <Text style={styles.date}>
                {new Date(p.createdAt).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 24, gap: 14, paddingBottom: 36 },
  title: {
    fontFamily: typography.bold,
    fontSize: 28,
    fontWeight: '700',
    color: colors.navy,
  },
  subtitle: {
    fontFamily: typography.medium,
    fontSize: 13,
    color: colors.steel,
    marginBottom: 6,
  },
  card: { gap: 4 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  purpose: {
    fontFamily: typography.bold,
    fontSize: 15,
    fontWeight: '700',
    color: colors.navy,
  },
  amount: {
    fontFamily: typography.bold,
    fontSize: 18,
    fontWeight: '700',
    color: colors.blue,
  },
  date: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.steel,
  },
  emptyText: {
    fontFamily: typography.medium,
    fontSize: 14,
    color: colors.steel,
  },
});
