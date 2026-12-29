import { Button, Card, ConfirmDialog, Row, T, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { Photo } from '@/components/photo';
import { api, errorText, useApi, useSend } from '@/lib/api';
import { dots, fmtDate, memberType, relationLabel } from '@/lib/format';
import { go } from '@/lib/nav';
import type { FamilyItem, List } from '@/types';

export default function Family() {
  const q = useApi<List<FamilyItem>>('/family');
  const [removing, setRemoving] = useState<FamilyItem | null>(null);
  const remove = useSend((id: string) => api.del(`/family/${id}`), () => setRemoving(null));

  return (
    <Page q={q} title={tr('Manage family membership')} gap={12} footer={<Button small label={tr('+  Add Family Member')} onPress={() => go('/family/add')} testID="add-family" />}>
      {({ items }) => (
        <>
          <Button small label={tr('Renew memberships')} onPress={() => go('/membership/renew')} />
          <T v="17S">{items.length === 1 ? tr('1 family member') : tr('{n} family members', { n: items.length })}</T>
          {items.map((m) => (
            <Card key={m.memberId} pad={14} r={16} gap={10}>
              <T v="17S">{m.fullName}</T>
              <Row gap={10}>
                <Photo name={m.fullName} size={49} bg={m.isMe ? 'limeTint' : 'tint'} c={m.isMe ? 'limeDark' : 'ink'} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="12M" c="steel">{dots(relationLabel(m.relation, m.gender), tr('ID {id}', { id: m.membershipNo }))}</T>
                  <T v="12M" c="steel">{tr('Born {day}', { day: fmtDate(m.birthDate) })}</T>
                </View>
                {m.isMe || m.type === 'MAIN' ? (
                  <T v="12S" c="steel">{m.isMe ? tr('Your account') : tr('Main member')}</T>
                ) : (
                  <Button small kind="secondary" label={tr('Delete')} style={{ backgroundColor: '#FEF0EF', borderWidth: 0 }} onPress={() => { remove.reset(); setRemoving(m); }} testID={`remove-${m.membershipNo}`} />
                )}
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="12S" c="ink">{m.type === 'MAIN' ? tr('Active Member (main)') : memberType(m.type)}</T>
                {m.isMe ? <Button small kind="secondary" label={tr('View my dashboard')} onPress={() => go('/dashboard')} />
                  : <Button small kind="secondary" label={tr('View record')} onPress={() => go(`/family/${m.memberId}`)} testID={`record-${m.membershipNo}`} />}
              </Row>
            </Card>
          ))}
          <ConfirmDialog
            visible={!!removing}
            title={tr('Remove {name}?', { name: removing?.fullName ?? '' })}
            message={tr('{name} (ID {id}) will no longer be on your family membership. You can add them again later.', { name: removing?.fullName ?? '', id: removing?.membershipNo ?? '' })}
            safe={tr('Cancel')}
            action={tr('Remove from family')}
            loading={remove.isPending}
            error={remove.error ? errorText(remove.error) : null}
            onClose={() => setRemoving(null)}
            onConfirm={() => remove.mutate(removing!.memberId)}
          />
        </>
      )}
    </Page>
  );
}
