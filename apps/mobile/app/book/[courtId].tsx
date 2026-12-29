import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClientError } from '@sportex/shared';
import {
  BackButton,
  Button,
  Card,
  Input,
  StateView,
  SuccessScreen,
  colors,
  typography,
} from '@sportex/ui';
import { api } from '../../src/lib/api';

interface SlotsResponse {
  court: { id: string; name: string; pricePerHourEgp: number };
  date: string;
  slots: Array<{ hour: number; available: boolean }>;
}

export default function BookCourtDetailScreen() {
  const { courtId } = useLocalSearchParams<{ courtId: string }>();
  const qc = useQueryClient();

  const dates = useMemo(() => {
    const arr: string[] = [];
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      arr.push(d.toISOString().slice(0, 10));
    }
    return arr;
  }, []);

  const [selectedDate, setSelectedDate] = useState(dates[0]);
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const [duration, setDuration] = useState(1);
  const [step, setStep] = useState<'pick' | 'checkout' | 'confirmed'>('pick');
  const [cardNumber, setCardNumber] = useState('4242424242424242');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const slotsQuery = useQuery({
    queryKey: ['court-slots', courtId, selectedDate],
    queryFn: () =>
      api.get<SlotsResponse>(`/courts/${courtId}/slots?date=${selectedDate}`),
    enabled: Boolean(courtId),
  });

  if (step === 'confirmed' && slotsQuery.data) {
    return (
      <SuccessScreen
        title="Your court is booked"
        subtitle="We’ve sent your receipt and added this booking to Payments."
        cardTitle={slotsQuery.data.court.name}
        cardDetails={`${selectedDate}  •  ${selectedHour}:00  •  ${duration} hour(s)`}
        primaryLabel="Done"
        onPrimaryPress={() => router.replace('/(member)/home')}
        secondary="button"
        secondaryLabel="Back to courts"
        onSecondaryPress={() => router.replace('/book')}
      />
    );
  }

  const handleCheckout = async () => {
    if (selectedHour === null || !courtId) return;
    setError(null);
    setLoading(true);
    try {
      const idempotencyKey = `book_${courtId}_${selectedDate}_${selectedHour}_${Date.now()}`;
      const created = await api.post<{
        booking: { id: string };
        payment: { id: string };
      }>(
        '/bookings',
        {
          courtId,
          bookingDate: selectedDate,
          startHour: selectedHour,
          durationHours: duration,
        },
        { idempotencyKey },
      );

      await api.post(`/payments/${created.payment.id}/confirm-mock`, {
        cardNumber,
      });

      await qc.invalidateQueries({ queryKey: ['bookings'] });
      await qc.invalidateQueries({ queryKey: ['payments'] });
      await qc.invalidateQueries({ queryKey: ['court-slots', courtId] });
      setStep('confirmed');
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Payment could not be completed.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton
          onPress={() => {
            if (step === 'checkout') setStep('pick');
            else router.back();
          }}
        />
        <Text style={styles.title}>
          {slotsQuery.data?.court.name ?? 'Book court'}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {slotsQuery.isLoading ? (
        <StateView mode="loading" />
      ) : slotsQuery.isError || !slotsQuery.data ? (
        <StateView
          mode="error"
          message="Could not load court slots."
          onRetry={() => slotsQuery.refetch()}
        />
      ) : step === 'pick' ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.sectionTitle}>Pick a date</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
            {dates.map((d) => {
              const active = d === selectedDate;
              return (
                <Pressable
                  key={d}
                  onPress={() => {
                    setSelectedDate(d);
                    setSelectedHour(null);
                  }}
                  style={[styles.dateChip, active && styles.dateChipActive]}
                >
                  <Text style={[styles.dateText, active && styles.dateTextActive]}>
                    {d.slice(5)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.sectionTitle}>Duration</Text>
          <View style={styles.rowGap}>
            {[1, 2, 3].map((h) => {
              const active = duration === h;
              return (
                <Pressable
                  key={h}
                  onPress={() => setDuration(h)}
                  style={[styles.durChip, active && styles.dateChipActive]}
                >
                  <Text style={[styles.dateText, active && styles.dateTextActive]}>
                    {h}h
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionTitle}>Available slots</Text>
          <View style={styles.slotsGrid}>
            {slotsQuery.data.slots.map((s) => {
              const active = selectedHour === s.hour;
              return (
                <Pressable
                  key={s.hour}
                  disabled={!s.available}
                  onPress={() => setSelectedHour(s.hour)}
                  style={[
                    styles.slotBtn,
                    !s.available && styles.slotTaken,
                    active && styles.slotActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.slotText,
                      !s.available && styles.slotTakenText,
                      active && styles.slotActiveText,
                    ]}
                  >
                    {s.hour}:00
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Button
            label={`Continue • ${slotsQuery.data.court.pricePerHourEgp * duration} EGP`}
            disabled={selectedHour === null}
            onPress={() => setStep('checkout')}
          />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>{slotsQuery.data.court.name}</Text>
            <Text style={styles.summaryMeta}>
              {selectedDate}  •  {selectedHour}:00 ({duration}h)
            </Text>
            <Text style={styles.summaryPrice}>
              Total: {slotsQuery.data.court.pricePerHourEgp * duration} EGP
            </Text>
          </Card>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Input
            label="Card number"
            placeholder="4242 4242 4242 4242"
            keyboardType="number-pad"
            value={cardNumber}
            onChangeText={setCardNumber}
          />

          <Button
            label={`Pay ${slotsQuery.data.court.pricePerHourEgp * duration} EGP`}
            loading={loading}
            onPress={handleCheckout}
          />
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
  content: { padding: 24, gap: 16 },
  sectionTitle: {
    fontFamily: typography.bold,
    fontSize: 15,
    fontWeight: '700',
    color: colors.navy,
  },
  rowGap: { flexDirection: 'row', gap: 8 },
  dateChip: {
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  durChip: {
    paddingHorizontal: 18,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  dateChipActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  dateText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.navy },
  dateTextActive: { color: colors.lime },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slotBtn: {
    width: '30%',
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotTaken: { backgroundColor: '#E8EDF2', opacity: 0.5 },
  slotActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  slotText: { fontFamily: typography.semiBold, fontSize: 14, color: colors.navy },
  slotTakenText: { color: colors.steel },
  slotActiveText: { color: colors.white },
  summaryCard: { gap: 6 },
  summaryTitle: { fontFamily: typography.bold, fontSize: 18, color: colors.navy },
  summaryMeta: { fontFamily: typography.medium, fontSize: 13, color: colors.steel },
  summaryPrice: { fontFamily: typography.bold, fontSize: 18, color: colors.blue, marginTop: 4 },
  errorBanner: { backgroundColor: colors.redTint, borderRadius: 12, padding: 12 },
  errorText: { fontFamily: typography.semiBold, fontSize: 13, color: colors.red },
});
