'use client';

import { fmtDate, ymdOf } from '@sportex/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, Load } from '@/components/ui';
import { useApi } from '@/lib/api';

interface Item { id: string; status: string; playerName: string; teamName: string; bodyArea: string; side: string; painLevel: number; coachName: string; occurredAt: string; planSent: boolean; openQuestions: number }

export default function Inbox() {
  const q = useApi<{ items: Item[] }>('/doctor/cases');
  const [closed, setClosed] = useState(false);
  return (
    <>
      <div><h1>Injury inbox</h1><p className="muted">Reports from coaches. Only you, the player and the parents of a minor see the details. Every time you open a case it is logged.</p></div>
      <div className="tabs"><button aria-pressed={!closed} onClick={() => setClosed(false)}>Open cases</button><button aria-pressed={closed} onClick={() => setClosed(true)}>Closed</button></div>
      <Load q={q}>
        {({ items }) => {
          const rows = items.filter((c) => (c.status === 'CLEARED') === closed);
          return rows.length ? rows.map((c) => (
            <Link key={c.id} href={`/doctor/cases/${c.id}`} className="card stat">
              <div className="row"><h2>{c.playerName}</h2>{closed ? <span className="chip ok">Cleared</span> : c.planSent ? <span className="chip">Plan sent</span> : <span className="chip wait">New report</span>}{c.openQuestions ? <span className="chip bad">{c.openQuestions === 1 ? '1 question' : `${c.openQuestions} questions`}</span> : null}</div>
              <p>{`${c.bodyArea}${c.side === 'Both' ? '' : `, ${c.side.toLowerCase()}`} • pain ${c.painLevel}/10`}</p>
              <small>{`${c.teamName} • ${c.coachName} • ${fmtDate(ymdOf(c.occurredAt))}`}</small>
            </Link>
          )) : <Empty>{closed ? 'No closed cases.' : 'No open cases.'}</Empty>;
        }}
      </Load>
    </>
  );
}
