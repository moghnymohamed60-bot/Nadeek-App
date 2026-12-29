'use client';

import { fmtLong } from '@sportex/shared';
import { ReviewPage } from '@/components/review';
import { Facts } from '@/components/ui';

interface Item { id: string; refCode: string; visitorName: string; visitorAge: number; visitorPhone: string; visitDate: string; memberName: string; membershipNo: string }

export default function Visitors() {
  return (
    <ReviewPage<Item> title="Visitor invitations" intro="Approving sends the member a QR pass that works once, on the visit date." path="/admin/visitors" name={(v) => v.visitorName} approveLabel="Approve date">
      {(v) => (
        <>
          <h2>{v.visitorName}</h2>
          <Facts items={[['Visit date', fmtLong(v.visitDate)], ['Request', v.refCode], ['Age', v.visitorAge], ['Phone', v.visitorPhone], ['Invited by', `${v.memberName} (${v.membershipNo})`]]} />
        </>
      )}
    </ReviewPage>
  );
}
