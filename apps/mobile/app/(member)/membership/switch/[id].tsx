import { Badge, Button, Card, colors, IconTile, Row, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Done } from '@/components/done';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { fmtDate, ymdOf } from '@/lib/format';
import { finish } from '@/lib/nav';
import type { SwitchView } from '@/types';

export default function SwitchStatus() {
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const q = useApi<SwitchView>(`/memberships/switch/${id}`);
  const line = (label: string, value: React.ReactNode) => (
    <Row style={{ justifyContent: 'space-between', minHeight: 32 }}><T v="12M" c="steel">{label}</T>{typeof value === 'string' ? <T v="12S">{value}</T> : value}</Row>
  );
  return (
    <Page q={q} title={sent ? tr('Request submitted') : tr('Your request')} right={<Done onPress={() => finish('/services')} />}>
      {(r) => {
        const look = {
          PENDING: { icon: 'check', bg: 'lime', c: 'navy', title: tr('Your request was sent to the Club Admin'), chip: <Badge label={tr('Under review')} bg="amberTint" c="amber" />, text: tr('You will get a notification when the Club Admin decides') },
          APPROVED: { icon: 'check', bg: 'lime', c: 'navy', title: tr('You are now a main member'), chip: <Badge label={tr('Approved')} bg="limeTint" c="limeDark" />, text: tr('Your member ID stays the same') },
          REJECTED: { icon: 'close', bg: 'redTint', c: 'red', title: tr('Your request was not approved'), chip: <Badge label={tr('Not approved')} bg="redTint" c="red" />, text: r.note ?? tr('Contact the club administration for details') },
        } as const;
        const v = look[r.status];
        const half = { flex: 1, paddingHorizontal: 4 };
        return (
          <Card pad={16} r={16}>
            <IconTile name={v.icon} bg={v.bg} c={v.c} size={88} r={22} icon={42} />
            <View>
              <T v="20B" accessibilityRole="header">{v.title}</T>
              <T v="14M" c="steel">{tr('Request reference  {code}', { code: r.refCode })}</T>
            </View>
            <View style={{ backgroundColor: colors.bg, borderRadius: 14, padding: 14, gap: 8 }}>
              <T v="16S">{tr('Switch to main membership')}</T>
              <T v="12M" c="steel">{tr('Member: {name}  -  ID {id}', { name: r.memberName, id: r.membershipNo })}</T>
              {line(tr('Documents'), tr('{n} of 8 attached', { n: r.documents.length }))}
              {line(tr('Submitted'), fmtDate(ymdOf(r.createdAt)))}
              {line(tr('Status'), v.chip)}
            </View>
            <T v="12M" c="steel">{v.text}</T>
            <Row gap={10}>
              <Button small label={tr('My membership')} style={half} onPress={() => finish('/membership')} />
              {r.status === 'REJECTED'
                ? <Button small kind="secondary" label={tr('Apply again')} style={half} onPress={() => finish('/membership/switch')} />
                : <Button small kind="secondary" label={tr('Back to services')} style={half} onPress={() => finish('/services')} />}
            </Row>
          </Card>
        );
      }}
    </Page>
  );
}
