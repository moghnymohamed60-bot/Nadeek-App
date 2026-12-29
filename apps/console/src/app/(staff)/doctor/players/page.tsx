'use client';

import { fmtDate, ymdOf } from '@sportex/shared';
import { useState } from 'react';
import { ClearanceDialog } from '@/components/clearance';
import { Empty, Load } from '@/components/ui';
import { useApi } from '@/lib/api';

interface Item { playerId: string; fullName: string; teamName: string; jerseyNumber: number | null; status: 'CLEARED' | 'MEDICAL_HOLD'; since: string | null }

export default function Players() {
  const q = useApi<{ items: Item[] }>('/doctor/players');
  const [find, setFind] = useState('');
  const [open, setOpen] = useState<Item | null>(null);
  return (
    <>
      <div><h1>Players</h1><p className="muted">The coach sees only Cleared or Medical hold</p></div>
      <label>Search by name or team<input type="search" value={find} onChange={(e) => setFind(e.target.value)} /></label>
      <Load q={q}>
        {({ items }) => {
          const word = find.trim().toLowerCase();
          const rows = items.filter((p) => `${p.fullName} ${p.teamName}`.toLowerCase().includes(word)).sort((a, b) => Number(b.status === 'MEDICAL_HOLD') - Number(a.status === 'MEDICAL_HOLD'));
          return rows.length ? rows.slice(0, 100).map((p) => {
            const held = p.status === 'MEDICAL_HOLD';
            return (
              <article key={p.playerId} className="card" aria-label={p.fullName}>
                <div className="row between">
                  <div><div className="row"><h3>{p.fullName}</h3><span className={`chip ${held ? 'bad' : 'ok'}`}>{held ? 'Medical hold' : 'Cleared'}</span></div><small>{`${p.teamName}${p.jerseyNumber == null ? '' : ` • #${p.jerseyNumber}`}${p.since ? ` • since ${fmtDate(ymdOf(p.since))}` : ''}`}</small></div>
                  <button className={held ? '' : 'dangerSoft'} onClick={() => setOpen(p)}>{held ? 'Clear to train' : 'Put on hold'}</button>
                </div>
              </article>
            );
          }) : <Empty>No players found.</Empty>;
        }}
      </Load>
      {open ? <ClearanceDialog playerId={open.playerId} name={open.fullName} held={open.status === 'MEDICAL_HOLD'} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
