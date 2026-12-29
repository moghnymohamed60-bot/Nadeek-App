import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { BackButton, Card, Chip, StateView, colors, typography } from '@sportex/ui';
import { api } from '../../src/lib/api';

interface Court {
  id: string;
  name: string;
  sportType: 'PADEL' | 'FOOTBALL';
  pricePerHourEgp: number;
}

interface BookingItem {
  id: string;
  bookingDate: string;
  startHour: number;
  durationHours: number;
  status: string;
  priceEgp: number;
  court: { name: string };
}

export default function BookCourtsScreen() {
  const [filter, setFilter] = useState<'ALL' | 'PADEL' | 'FOOTBALL'>('ALL');

  const courtsQuery = useQuery({
    queryKey: ['courts', filter],
    queryFn: () =>
      api.get<{ items: Court[] }>(
        filter === 'ALL' ? '/courts' : `/courts?sportType=${filter}`,
      ),
  });

  const bookingsQuery = useQuery({
    queryKey: ['bookings'],
    queryFn: () => api.get<{ items: BookingItem[] }>('/bookings'),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>Book a court</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.filterRow}>
        {(['ALL', 'PADEL', 'FOOTBALL'] as const).map((f) => {
          const active = filter === f;
          return (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {f === 'ALL' ? 'All' : f === 'PADEL' ? 'Padel' : 'Football'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {courtsQuery.isLoading ? (
        <StateView mode="loading" />
      ) : courtsQuery.isError ? (
        <StateView
          mode="error"
          message="Could not load courts."
          onRetry={() => courtsQuery.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {courtsQuery.data!.items.map((court) => (
            <Pressable
              key={court.id}
              onPress={() => router.push(`/book/${court.id}`)}
            >
              <Card style={styles.courtCard}>
                <View style={styles.row}>
                  <Text style={styles.courtName}>{court.name}</Text>
                  <Chip label={court.sportType} variant="blueTint" />
                </View>
                <Text style={styles.price}>{court.pricePerHourEgp} EGP / hour</Text>
              </Card>
            </Pressable>
          ))}

          {(bookingsQuery.data?.items.length ?? 0) > 0 ? (
            <View style={styles.myBookingsSection}>
              <Text style={styles.sectionTitle}>My bookings</Text>
              {bookingsQuery.data!.items.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => router.push(`/bookings/${b.id}`)}
                >
                  <Card style={styles.bookingRow}>
                    <View>
                      <Text style={styles.bookingCourt}>{b.court.name}</Text>
                      <Text style={styles.bookingMeta}>
                        {b.bookingDate.slice(0, 10)} • {b.startHour}:00 ({b.durationHours}h)
                      </Text>
                    </View>
                    <Chip
                      label={b.status}
                      variant={
                        b.status === 'CONFIRMED'
                          ? 'limeTint'
                          : b.status === 'CANCELLED'
                            ? 'redTint'
                            : 'blueTint'
                      }
                    />
                  </Card>
                </Pressable>
              ))}
            </View>
          ) : null}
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
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 8,
    marginBottom: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  filterText: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.steel,
  },
  filterTextActive: { color: colors.lime },
  list: { padding: 24, gap: 12 },
  courtCard: { gap: 6 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  courtName: {
    fontFamily: typography.bold,
    fontSize: 17,
    fontWeight: '700',
    color: colors.navy,
  },
  price: {
    fontFamily: typography.semiBold,
    fontSize: 14,
    color: colors.blue,
  },
  myBookingsSection: { marginTop: 16, gap: 10 },
  sectionTitle: {
    fontFamily: typography.bold,
    fontSize: 16,
    fontWeight: '700',
    color: colors.navy,
  },
  bookingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bookingCourt: {
    fontFamily: typography.bold,
    fontSize: 15,
    color: colors.navy,
  },
  bookingMeta: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.steel,
  },
});
