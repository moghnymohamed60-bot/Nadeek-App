'use client';

import { fmtDate, fmtEgp, ymdOf } from '@sportex/shared';
import { useState } from 'react';
import { Dialog, Empty, Facts, Load, Problem } from '@/components/ui';
import { api, useApi, useSend } from '@/lib/api';

interface Item { id: string; amountEgp: number; createdAt: string; title: string; memberName: string; membershipNo: string }

export default function Payments() {
  const q = useApi<{ items: Item[] }>('/admin/payments');
  const [open, setOpen] = useState<Item | null>(null);
  const send = useSend((id: string) => api.post(`/admin/payments/${id}/received`), () => setOpen(null));
  return (
    <>
      <div><h1>Club payments</h1><p className="muted">Members who chose to pay at the club. The membership starts when you confirm the money.</p></div>
      <Load q={q}>
        {({ items }) => items.length ? items.map((p) => (
          <article key={p.id} className="card"><div className="row between"><div><h2>{`${p.memberName}, ${fmtEgp(p.amountEgp)}`}</h2><Facts items={[['For', p.title], ['Member ID', p.membershipNo], ['Asked on', fmtDate(ymdOf(p.createdAt))]]} /></div><button onClick={() => { send.reset(); setOpen(p); }}>Payment received</button></div></article>
        )) : <Empty>No payments are waiting.</Empty>}
      </Load>
      {open ? (
        <Dialog title="Confirm the payment" onClose={() => setOpen(null)}>
          <form onSubmit={(e) => { e.preventDefault(); send.mutate(open.id); }}>
            <p>{`You received ${fmtEgp(open.amountEgp)} from ${open.memberName} for ${open.title}.`}</p>
            <Problem error={send.error} />
            <button disabled={send.isPending}>Yes, received</button>
          </form>
        </Dialog>
      ) : null}
    </>
  );
}
