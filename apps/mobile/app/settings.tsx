import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton, Button, Card, colors, typography } from '@sportex/ui';
import { api } from '../src/lib/api';

export default function SettingsScreen() {
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await api.get('/members/me/export');
      Alert.alert('Data Export Ready', 'Your personal data export has been generated and logged.');
    } catch {
      Alert.alert('Error', 'Unable to export data right now.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Personal Data (PDPL 151/2020)</Text>
          <Text style={styles.cardBody}>
            Download a copy of your club profile, bookings, and payment records.
          </Text>
          <Button
            label="Export my data"
            variant="secondary"
            onPress={handleExport}
            loading={exporting}
          />
        </Card>
      </ScrollView>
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
  card: { gap: 12 },
  cardTitle: { fontFamily: typography.bold, fontSize: 16, color: colors.navy },
  cardBody: { fontFamily: typography.medium, fontSize: 13, color: colors.steel },
});
