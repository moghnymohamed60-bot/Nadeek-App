import { Button, Card, colors, Row, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { dots } from '@/lib/format';
import { finish, go } from '@/lib/nav';
import type { Registration } from '@/types';

export default function RegistrationStatus() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi<Registration>(`/registrations/${id}`);
  return (
    <Page q={q} title={tr('Registration status')}>
      {(r) => {
        const team = dots(r.sportName, r.ageGroup);
        const [label, title, text] = {
          PENDING: [tr('Awaiting club admin review'), tr('Your registration request is with the sports team'), tr('Not confirmed yet. We’ll notify you when the sports team assigns you to a team')],
          APPROVED: [tr('Approved'), tr('Welcome to the team'), tr('The registration is confirmed. The training plan is now in your schedule.')],
          REJECTED: [tr('Not approved'), tr('The sports team could not accept this request'), r.note ?? tr('You can choose another age group or sport, or contact the club for details.')],
        }[r.status] as [string, string, string];
        const small = { flex: 1, paddingHorizontal: 4 };
        return (
          <Card pad={16} r={16} gap={14}>
            <T v="12S" c={r.status === 'REJECTED' ? 'red' : r.status === 'APPROVED' ? 'green' : 'ink'} testID="registration-status">{label}</T>
            <T v="24B" accessibilityRole="header" style={{ lineHeight: 34 }}>{title}</T>
            <View>
              <T v="16S">{tr('{name} · ID {id}', { name: r.memberName, id: r.membershipNo })}</T>
              <T v="14M" c="steel">{team}</T>
            </View>
            <T v="16M">{text}</T>
            {r.status === 'PENDING' ? (
              <View style={{ backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 14, gap: 14 }}>
                <T v="16M">{tr('1. Club Admin reviews the request and team availability.')}</T>
                <T v="16M">{tr('2. You receive the assignment and any applicable payment details.')}</T>
                <T v="16M">{tr('3. Once confirmed, your training plan appears in your schedule.')}</T>
              </View>
            ) : null}
            <Row gap={10}>
              <Button small label={tr('Back to services')} style={small} onPress={() => finish('/services')} />
              {r.status === 'PENDING' ? <Button small kind="secondary" label={tr('View notifications')} style={small} onPress={() => go('/notifications')} /> : null}
              {r.status === 'APPROVED' ? <Button small kind="secondary" label={tr('My schedule')} style={small} onPress={() => go('/schedule')} /> : null}
              {r.status === 'REJECTED' ? <Button small kind="secondary" label={tr('Other sports')} style={small} onPress={() => finish('/register')} /> : null}
            </Row>
          </Card>
        );
      }}
    </Page>
  );
}
