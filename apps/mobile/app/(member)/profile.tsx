import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  Card,
  Chip,
  ConfirmDialog,
  ListRow,
  StateView,
  colors,
  typography,
} from '@sportex/ui';
import { api } from '../../src/lib/api';
import { useAuthStore } from '../../src/store/auth';

interface MemberProfile {
  fullName: string;
  membershipNo: string;
  type: 'MAIN' | 'AFFILIATE';
  birthDate: string;
  age: number;
  teams: Array<{ teamName: string }>;
  family: Array<{ id: string; relation: string; member: { fullName: string; membershipNo: string } }>;
}

export default function ProfileScreen() {
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<MemberProfile>('/members/me/profile'),
  });

  if (profileQuery.isLoading) return <StateView mode="loading" />;
  if (profileQuery.isError || !profileQuery.data) {
    return (
      <StateView
        mode="error"
        message="Unable to load profile."
        onRetry={() => profileQuery.refetch()}
      />
    );
  }

  const p = profileQuery.data;
  const initials = p.fullName
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout', { refreshToken }, { skipAuth: true });
    } catch {
      // ignore network error on logout
    }
    await clearAuth();
    router.replace('/(auth)/login');
  };

  const handleDeleteAccount = async (password?: string) => {
    if (!password) return;
    setDeleting(true);
    try {
      await api.post('/auth/delete-account', { password });
      setDeleteOpen(false);
      await clearAuth();
      router.replace('/(auth)/login');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>My profile</Text>
          <Pressable
            onPress={() => router.push('/settings')}
            style={styles.settingsBtn}
            accessibilityRole="button"
            accessibilityLabel="Settings"
          >
            <Text>⚙️</Text>
          </Pressable>
        </View>

        <Card style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.name}>{p.fullName}</Text>
          <Chip
            label={`${p.type === 'MAIN' ? 'Main' : 'Affiliate'} member${p.teams[0] ? `  •  ${p.teams[0].teamName}` : ''}`}
            variant="blueTint"
          />

          <View style={styles.statsBar}>
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{p.membershipNo}</Text>
              <Text style={styles.statLbl}>Member ID</Text>
            </View>
            <View style={styles.statDiv} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>
                {new Date(p.birthDate).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
              <Text style={styles.statLbl}>Born</Text>
            </View>
            <View style={styles.statDiv} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>{p.age}</Text>
              <Text style={styles.statLbl}>Age</Text>
            </View>
          </View>
        </Card>

        <View style={styles.shortcuts}>
          {[
            { label: 'Dashboard', icon: '📊', route: '/dashboard' },
            { label: 'Recovery', icon: '🩺', route: '/recovery' },
            { label: 'Payments', icon: '💳', route: '/(member)/payments' },
          ].map((s) => (
            <Pressable
              key={s.label}
              onPress={() => router.push(s.route as never)}
              style={styles.shortcutCard}
            >
              <View style={styles.shortcutIcon}>
                <Text>{s.icon}</Text>
              </View>
              <Text style={styles.shortcutLabel}>{s.label}</Text>
            </Pressable>
          ))}
        </View>

        <Card style={styles.listCard}>
          <ListRow
            title="Family members"
            subtitle={`${p.family.length} linked`}
            icon={<Text>👨‍👩‍👧</Text>}
            onPress={() => router.push('/family' as never)}
            showDivider
          />
          <ListRow
            title="Privacy policy"
            icon={<Text>🔒</Text>}
            onPress={() => router.push('/privacy')}
            showDivider
          />
          <ListRow
            title="About Sportex"
            icon={<Text>ℹ️</Text>}
            onPress={() => router.push('/about')}
            showDivider
          />
          <ListRow
            title="Log out"
            icon={<Text>🚪</Text>}
            iconBg="#E3E7EE"
            onPress={handleLogout}
            showDivider
          />
          <ListRow
            title="Delete account"
            icon={<Text>🗑️</Text>}
            destructive
            onPress={() => setDeleteOpen(true)}
          />
        </Card>
      </ScrollView>

      <ConfirmDialog
        visible={deleteOpen}
        title="Delete your account?"
        description="This permanently deletes:"
        bullets={[
          'Your bookings and court reservations',
          'Your links to family members',
          'Your payment history and receipts',
          'This can’t be undone.',
        ]}
        safeLabel="Keep my account"
        destructiveLabel="Delete account"
        requirePassword
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 24, gap: 18, paddingBottom: 36 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 28,
    fontWeight: '700',
    color: colors.navy,
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCard: { alignItems: 'center', gap: 12, padding: 20 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.blue,
    borderWidth: 3,
    borderColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: typography.bold,
    fontSize: 26,
    fontWeight: '700',
    color: colors.white,
  },
  name: {
    fontFamily: typography.bold,
    fontSize: 22,
    fontWeight: '700',
    color: colors.navy,
  },
  statsBar: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 16,
    padding: 12,
    width: '100%',
    alignItems: 'center',
  },
  statCol: { flex: 1, alignItems: 'center' },
  statDiv: { width: 1, height: 32, backgroundColor: colors.cardBorder },
  statVal: {
    fontFamily: typography.bold,
    fontSize: 14,
    fontWeight: '700',
    color: colors.navy,
  },
  statLbl: {
    fontFamily: typography.medium,
    fontSize: 11,
    color: colors.steel,
  },
  shortcuts: { flexDirection: 'row', gap: 10 },
  shortcutCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 8,
  },
  shortcutIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutLabel: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.navy,
  },
  listCard: { paddingVertical: 4, paddingHorizontal: 16 },
});
