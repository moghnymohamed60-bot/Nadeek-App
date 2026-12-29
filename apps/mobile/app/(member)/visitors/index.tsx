import { Button, Color, ListCard, ListRow, StateView, tr } from '@sportex/ui';
import React from 'react';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { dots, fmtDay } from '@/lib/format';
import { go } from '@/lib/nav';
import type { Invite, InviteStatus, List } from '@/types';

export function inviteLabel(status: InviteStatus): { label: string; bg: Color; c: Color } {
  switch (status) {
    case 'PENDING': return { label: tr('Waiting for club admin'), bg: 'limeTint', c: 'limeDark' };
    case 'APPROVED': return { label: tr('Confirmed • QR sent'), bg: 'tint', c: 'ink' };
    case 'COMPLETED': return { label: tr('Visit completed'), bg: 'tint', c: 'ink' };
    case 'REJECTED': return { label: tr('Date not approved'), bg: 'redTint', c: 'red' };
    case 'CANCELLED': return { label: tr('Cancelled'), bg: 'greyTint', c: 'steel' };
    default: return { label: tr('Date passed'), bg: 'greyTint', c: 'steel' };
  }
}

export default function Visitors() {
  const q = useApi<List<Pick<Invite, 'id' | 'refCode' | 'visitorName' | 'visitDate' | 'status'>>>('/visitors');
  return (
    <Page q={q} title={tr('Visitor pass')} subtitle={tr('Invite a guest with a QR pass')} footer={<Button label={tr('New invitation')} onPress={() => go('/visitors/new')} testID="new-invite" />}>
      {({ items }) => items.length ? (
        <ListCard>
          {items.map((i) => <ListRow key={i.id} icon="visitor" title={i.visitorName} subtitle={dots(fmtDay(i.visitDate), inviteLabel(i.status).label)} onPress={() => go(`/visitors/${i.id}`)} testID={`invite-${i.refCode}`} />)}
        </ListCard>
      ) : <StateView mode="empty" icon="visitor" title={tr('No invitations yet')} message={tr('Invite a guest and the club admin approves the visit date. You then get a QR pass for the gate.')} />}
    </Page>
  );
}
