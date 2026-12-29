'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { homeOf, logOut, Overview, useApi, useUser } from '@/lib/api';



const LINKS: Record<string, [string, string, keyof Overview | null][]> = {
  ADMIN: [
    ['/admin', 'Overview', null],
    ['/admin/registrations', 'Registrations', 'registrations'],
    ['/admin/visitors', 'Visitors', 'visitors'],
    ['/admin/switches', 'Switch requests', 'switches'],
    ['/admin/families', 'Family links', 'families'],
    ['/admin/payments', 'Club payments', 'payments'],
    ['/admin/messages', 'Messages', 'messages'],
    ['/admin/announcements', 'Announcements', null],
    ['/admin/courts', 'Courts', null],
    ['/admin/plans', 'Membership plans', null],
    ['/admin/trips', 'Trips', null],
    ['/gate', 'Gate', null],
  ],
  DOCTOR: [['/doctor', 'Injury inbox', null], ['/doctor/players', 'Players', null]],
  GATE: [['/gate', 'Gate', null]],
};

function Counts({ name }: { name: keyof Overview }) {
  const n = useApi<Overview>('/admin/overview').data?.[name];
  return n ? <span className="count" aria-label={`${n} waiting`}>{n}</span> : null;
}

export default function StaffLayout({ children }: { children: ReactNode }) {
  const user = useUser();
  const path = usePathname();
  const router = useRouter();
  const links = user ? LINKS[user.role] ?? [] : [];
  // Every request is checked again by the API. This only keeps people on their own pages.
  const allowed = links.some(([href]) => path === href || (href !== '/admin' && path.startsWith(`${href}/`)));
  useEffect(() => {
    if (user === null) router.replace('/');
    else if (user && !allowed) router.replace(homeOf(user.role) ?? '/');
  }, [user, allowed, router]);
  if (!user || !allowed) return null;
  const current = links.map(([href]) => href).filter((h) => path === h || path.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  return (
    <div className="shell">
      <nav className="side" aria-label="Main">
        <img src="/logo-light.svg" alt="Sportex" width={130} height={31} />
        {links.map(([href, label, count]) => <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}>{label}{count ? <Counts name={count} /> : null}</Link>)}
        <div className="who">{user.fullName}<br />{user.email}</div>
        <button onClick={() => void logOut()}>Log out</button>
      </nav>
      <main>{children}</main>
    </div>
  );
}
