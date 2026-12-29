'use client';

import React, { useState } from 'react';
import { api, useApi, useSend } from '@/lib/api';
import { Dialog, Empty, Load, Problem } from './ui';

type Status = 'PENDING' | 'APPROVED' | 'REJECTED';
type Decision = 'APPROVED' | 'REJECTED';
const TABS: [Status, string][] = [['PENDING', 'Waiting'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected']];

/** A queue of requests that an admin approves or rejects. The person gets a notification with the note. */
export function ReviewPage<T extends { id: string }>({
  title, intro, path, tabs = true, name, approveLabel = 'Approve', children,
}: {
  title: string;
  intro: string;
  path: string;
  tabs?: boolean;
  name: (item: T) => string;
  approveLabel?: string;
  children: (item: T) => React.ReactNode;
}) {
  const [status, setStatus] = useState<Status>('PENDING');
  const q = useApi<{ items: T[] }>(tabs ? `${path}?status=${status}` : path);
  const [open, setOpen] = useState<{ item: T; decision: Decision } | null>(null);
  const [note, setNote] = useState('');
  const send = useSend((v: { id: string; decision: Decision }) => api.post(`${path}/${v.id}/review`, { decision: v.decision, note: note.trim() || undefined }), () => setOpen(null));
  const ask = (item: T, decision: Decision) => { send.reset(); setNote(''); setOpen({ item, decision }); };
  const reject = open?.decision === 'REJECTED';
  return (
    <>
      <div><h1>{title}</h1><p className="muted">{intro}</p></div>
      {tabs ? <div className="tabs">{TABS.map(([s, label]) => <button key={s} aria-pressed={s === status} onClick={() => setStatus(s)}>{label}</button>)}</div> : null}
      <Load q={q}>
        {({ items }) => items.length ? items.map((item) => (
          <article key={item.id} className="card" aria-label={name(item)}>
            {children(item)}
            {status === 'PENDING' ? <div className="row"><button onClick={() => ask(item, 'APPROVED')}>{approveLabel}</button><button className="dangerSoft" onClick={() => ask(item, 'REJECTED')}>Reject</button></div> : null}
          </article>
        )) : <Empty>{status === 'PENDING' ? 'Nothing is waiting.' : 'Nothing here yet.'}</Empty>}
      </Load>
      {open ? (
        <Dialog title={`${reject ? 'Reject' : approveLabel}: ${name(open.item)}`} onClose={() => setOpen(null)}>
          <form onSubmit={(e) => { e.preventDefault(); send.mutate({ id: open.item.id, decision: open.decision }); }}>
            <label>{reject ? 'Reason (the member reads this)' : 'Note for the member (optional)'}<textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} required={reject} /></label>
            <Problem error={send.error} />
            <button className={reject ? 'danger' : ''} disabled={send.isPending}>{reject ? 'Reject' : approveLabel}</button>
          </form>
        </Dialog>
      ) : null}
    </>
  );
}
