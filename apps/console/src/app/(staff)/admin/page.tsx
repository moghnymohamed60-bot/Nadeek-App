'use client';

import Link from 'next/link';
import { Load } from '@/components/ui';
import { Overview, useApi } from '@/lib/api';

const TILES: [keyof Overview, string, string][] = [
  ['registrations', 'Team registrations', '/admin/registrations'], ['visitors', 'Visitor invitations', '/admin/visitors'], ['switches', 'Switch requests', '/admin/switches'],
  ['families', 'Family links', '/admin/families'], ['payments', 'Payments at the club', '/admin/payments'], ['messages', 'Messages from members', '/admin/messages'],
];

export default function OverviewPage() {
  const q = useApi<Overview>('/admin/overview');
  return (
    <>
      <div><h1>Overview</h1><p className="muted">What is waiting for you</p></div>
      <Load q={q}>{(d) => <div className="grid">{TILES.map(([key, label, href]) => <Link key={key} href={href} className="card stat"><strong>{d[key]}</strong><span>{label}</span></Link>)}</div>}</Load>
    </>
  );
}
