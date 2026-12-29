import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton, Card, colors, typography } from '@sportex/ui';

export default function PrivacyScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>Privacy Policy</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.body}>
            Sportex processes your club membership, bookings, and medical clearance records in compliance with Egypt Personal Data Protection Law 151/2020. Medical diagnoses are strictly restricted to your club doctor, yourself, and your legal guardian if under 18.
          </Text>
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
  title: { fontFamily: typography.bold, fontSize: 20, color: colors.navy },
  content: { padding: 24 },
  body: { fontFamily: typography.regular, fontSize: 14, lineHeight: 22, color: colors.navy },
});
