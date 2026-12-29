import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton, Card, SportexLogo, colors, typography } from '@sportex/ui';

export default function AboutScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>About Us</Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <SportexLogo variant="onLight" showTagline size="md" />
          <Text style={styles.body}>
            Sportex is the all-in-one club and academy platform connecting members, athletes, coaches, doctors, and club operations.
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
  card: { gap: 16, alignItems: 'center', paddingVertical: 24 },
  body: {
    fontFamily: typography.medium,
    fontSize: 14,
    lineHeight: 22,
    color: colors.steel,
    textAlign: 'center',
  },
});
