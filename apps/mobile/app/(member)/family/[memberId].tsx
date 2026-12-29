import { Bar, Button, Card, Note, Row, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { ageToday, dots, firstName, fmtDate, fmtDay, fmtRange, memberType, relationLabel } from '@/lib/format';
import { finish, go } from '@/lib/nav';
import type { FamilyRecord } from '@/types';

export default function Record() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const q = useApi<FamilyRecord>(`/family/${memberId}`);
  return (
    <Page q={q} title={tr('Family member record')} gap={12}>
      {(r) => (
        <>
          <Card pad={16} r={16} gap={8}>
            <T v="12S" c="ink">{tr('Linked family membership · view only')}</T>
            <T v="24B" accessibilityRole="header">{r.fullName}</T>
            <T v="16S">{tr('{relation} • ID {id}', { relation: relationLabel(r.relation, r.gender), id: r.membershipNo })}</T>
            <T v="16M">{tr('Born {day}', { day: fmtDate(r.birthDate) })}</T>
            <T v="16S" c="ink">{memberType(r.type)}</T>
          </Card>
          {r.verified ? null : <Note icon="clock">{tr('The club still has to confirm this family link. Training details appear here after that.')}</Note>}
          <Card pad={16} r={16}>
            <T v="17S" accessibilityRole="header">{tr('Attendance')}</T>
            {r.attendance?.percent != null ? (
              <>
                <Row style={{ justifyContent: 'space-between' }}><T v="24B">{`${r.attendance.percent}%`}</T><T v="13M" c="steel">{tr('{a} of {b} sessions', { a: r.attendance.attended, b: r.attendance.total })}</T></Row>
                <Bar value={r.attendance.percent} />
              </>
            ) : <T v="16M">{tr('No attendance recorded yet')}</T>}
          </Card>
          <Card pad={16} r={16}>
            <T v="17S" accessibilityRole="header">{tr('Training plan & schedule')}</T>
            {r.teamName ? <T v="14S" c="ink">{r.teamName}</T> : null}
            {r.upcoming.map((s) => (
              <View key={s.id}><T v="15S">{s.title}</T><T v="13M" c="steel">{dots(fmtDay(s.day), fmtRange(s.startTime, s.endTime), s.location)}</T></View>
            ))}
            {r.teamName ? (r.upcoming.length ? null : <T v="16M">{tr('No sessions planned')}</T>) : <T v="16M">{r.verified ? tr('Not on a team or training plan yet') : tr('Waiting for the club')}</T>}
          </Card>
          {r.verified && r.relation === 'CHILD' && ageToday(r.birthDate) < 18 ? (
            <Row gap={10}>
              <Button small kind="secondary" label={tr('Dashboard')} style={{ flex: 1 }} onPress={() => go(`/dashboard?memberId=${memberId}`)} />
              <Button small kind="secondary" label={tr('Recovery')} style={{ flex: 1 }} onPress={() => go(`/recovery?memberId=${memberId}`)} />
            </Row>
          ) : !r.teamName && r.verified ? <Button small label={tr('Find a sport for {name}', { name: firstName(r.fullName) })} onPress={() => go('/register')} /> : null}
          <Button small kind="secondary" label={tr('Back to family membership')} onPress={() => finish('/family')} />
        </>
      )}
    </Page>
  );
}
