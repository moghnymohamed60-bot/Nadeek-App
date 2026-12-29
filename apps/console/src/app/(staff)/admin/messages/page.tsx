'use client';

import { fmtDate, ymdOf } from '@sportex/shared';
import { Empty, Load, Problem } from '@/components/ui';
import { api, useApi, useSend } from '@/lib/api';

interface Item { id: string; body: string; createdAt: string; name: string; email: string; phone: string | null }

export default function Messages() {
  const q = useApi<{ items: Item[] }>('/admin/messages');
  const close = useSend((id: string) => api.post(`/admin/messages/${id}/close`));
  return (
    <>
      <div><h1>Messages</h1><p className="muted">Sent from the app. Answer by email or phone, then close the message.</p></div>
      <Problem error={close.error} />
      <Load q={q}>
        {({ items }) => items.length ? items.map((m) => (
          <article key={m.id} className="card">
            <div><h2>{m.name}</h2><small>{fmtDate(ymdOf(m.createdAt))}</small></div>
            <p style={{ whiteSpace: 'pre-wrap' }}>{m.body}</p>
            <div className="row"><a className="button" href={`mailto:${m.email}`}>Answer by email</a>{m.phone ? <a href={`tel:${m.phone}`}>{m.phone}</a> : null}<button className="secondary" disabled={close.isPending} onClick={() => close.mutate(m.id)}>Close message</button></div>
          </article>
        )) : <Empty>No open messages.</Empty>}
      </Load>
    </>
  );
}
