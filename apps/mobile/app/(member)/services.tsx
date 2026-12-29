import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, ListRow, colors, t, typography } from '@sportex/ui';

export default function ServicesScreen() {
  const strings = t();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View>
          <Text style={styles.title}>{strings.services.title}</Text>
          <Text style={styles.subtitle}>{strings.services.subtitle}</Text>
        </View>

        <View style={styles.heroRow}>
          <Pressable
            onPress={() => router.push('/book' as never)}
            style={[styles.heroCard, { backgroundColor: colors.blue }]}
            accessibilityRole="button"
          >
            <View style={styles.heroIconBox}>
              <Text style={styles.heroEmoji}>🎾</Text>
            </View>
            <View>
              <Text style={styles.heroTitle}>{strings.services.bookCourt}</Text>
              <Text style={styles.heroSub}>{strings.services.bookCourtSub}</Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push('/trips' as never)}
            style={[styles.heroCard, { backgroundColor: colors.navy }]}
            accessibilityRole="button"
          >
            <View style={styles.heroIconBox}>
              <Text style={styles.heroEmoji}>✈️</Text>
            </View>
            <View>
              <Text style={styles.heroTitle}>{strings.services.bookTrip}</Text>
              <Text style={styles.heroSub}>6 club trips</Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupTitle}>{strings.services.trainingSection}</Text>
          <Card style={styles.listCard}>
            <ListRow
              title={strings.services.joinSport}
              subtitle={strings.services.joinSportSub}
              icon={<Text>⚽</Text>}
              onPress={() => router.push('/register' as never)}
              showDivider
            />
            <ListRow
              title={strings.services.mySchedule}
              subtitle={strings.services.myScheduleSub}
              icon={<Text>📅</Text>}
              onPress={() => router.push('/schedule')}
              showDivider
            />
            <ListRow
              title={strings.services.myDashboard}
              subtitle={strings.services.myDashboardSub}
              icon={<Text>📊</Text>}
              onPress={() => router.push('/dashboard')}
              showDivider
            />
            <ListRow
              title={strings.services.standings}
              subtitle={strings.services.standingsSub}
              icon={<Text>🏆</Text>}
              onPress={() => router.push('/standings')}
              showDivider
            />
            <ListRow
              title={strings.services.recovery}
              subtitle={strings.services.recoverySub}
              icon={<Text>🩺</Text>}
              onPress={() => router.push('/recovery' as never)}
            />
          </Card>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupTitle}>{strings.services.membershipSection}</Text>
          <Card style={styles.listCard}>
            <ListRow
              title={strings.services.membership}
              subtitle={strings.services.membershipSub}
              icon={<Text>🪪</Text>}
              onPress={() => router.push('/membership' as never)}
              showDivider
            />
            <ListRow
              title={strings.services.family}
              subtitle={strings.services.familySub}
              icon={<Text>👨‍👩‍👧</Text>}
              onPress={() => router.push('/family' as never)}
              showDivider
            />
            <ListRow
              title={strings.services.visitors}
              subtitle={strings.services.visitorsSub}
              icon={<Text>🎟️</Text>}
              onPress={() => router.push('/visitors' as never)}
            />
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 24, gap: 22, paddingBottom: 36 },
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
  },
  heroRow: { flexDirection: 'row', gap: 10 },
  heroCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    gap: 20,
  },
  heroIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEmoji: { fontSize: 18 },
  heroTitle: {
    fontFamily: typography.bold,
    fontSize: 17,
    fontWeight: '700',
    color: colors.onDarkText,
  },
  heroSub: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: 'rgba(244,247,251,0.75)',
  },
  group: { gap: 10 },
  groupTitle: {
    fontFamily: typography.bold,
    fontSize: 13,
    fontWeight: '700',
    color: colors.steel,
  },
  listCard: { paddingVertical: 4, paddingHorizontal: 16 },
});
