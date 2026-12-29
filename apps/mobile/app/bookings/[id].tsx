import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BackButton,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  StateView,
  SuccessScreen,
  colors,
  typography,
} from '@sportex/ui';
import { api } from '../../src/lib/api';

interface BookingDetail {
  id: string;
  bookingDate: string;
  startHour: number;
  durationHours: number;
  status: string;
  priceEgp: number;
  refundEgp: number | null;
  court: { name: string; sportType: string };
}

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelledResult, setCancelledResult] = useState<BookingDetail | null>(null);

  const query = useQuery({
    queryKey: ['booking', id],
    queryFn: () => api.get<BookingDetail>(`/bookings/${id}`),
    enabled: Boolean(id),
  });

  if (cancelledResult) {
    return (
      <SuccessScreen
        title="Booking cancelled"
        subtitle={
          cancelledResult.refundEgp && cancelledResult.refundEgp > 0
            ? `A refund of ${cancelledResult.refundEgp} EGP has been issued.`
            : 'Your booking slot has been released.'
        }
        cardTitle={cancelledResult.court.name}
        cardDetails={`${cancelledResult.bookingDate.slice(0, 10)}  •  ${cancelledResult.startHour}:00`}
        primaryLabel="Done"
        onPrimaryPress={() => router.replace('/book')}
        secondary="none"
      />
    );
  }

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const updated = await api.post<BookingDetail>(`/bookings/${id}/cancel`);
      await qc.invalidateQueries({ queryKey: ['bookings'] });
      await qc.invalidateQueries({ queryKey: ['payments'] });
      setConfirmOpen(false);
      setCancelledResult(updated);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>Booking details</Text>
        <View style={{ width: 44 }} />
      </View>

      {query.isLoading ? (
        <StateView mode="loading" />
      ) : query.isError || !query.data ? (
        <StateView
          mode="error"
          message="Could not load booking."
          onRetry={() => query.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Card style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.courtName}>{query.data.court.name}</Text>
              <Chip
                label={query.data.status}
                variant={
                  query.data.status === 'CONFIRMED'
                    ? 'limeTint'
                    : query.data.status === 'CANCELLED'
                      ? 'redTint'
                      : 'blueTint'
                }
              />
            </View>
            <Text style={styles.meta}>
              Date: {query.data.bookingDate.slice(0, 10)}
            </Text>
            <Text style={styles.meta}>
              Time: {query.data.startHour}:00 ({query.data.durationHours}h)
            </Text>
            <Text style={styles.price}>{query.data.priceEgp} EGP</Text>
          </Card>

          {query.data.status !== 'CANCELLED' ? (
            <Button
              label="Cancel booking"
              variant="destructiveGhost"
              onPress={() => setConfirmOpen(true)}
            />
          ) : null}
        </ScrollView>
      )}

      <ConfirmDialog
        visible={confirmOpen}
        title="Cancel this booking?"
        description="Cancellations 24h+ before start receive a 100% refund; 4–24h receive 50%."
        safeLabel="Keep booking"
        destructiveLabel="Cancel booking"
        loading={cancelling}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleCancel}
      />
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
  content: { padding: 24, gap: 16 },
  card: { gap: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  courtName: { fontFamily: typography.bold, fontSize: 18, color: colors.navy },
  meta: { fontFamily: typography.medium, fontSize: 14, color: colors.steel },
  price: { fontFamily: typography.bold, fontSize: 18, color: colors.blue, marginTop: 4 },
});
