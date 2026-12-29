'use client';

import { fmtDate, ymdOf } from '@sportex/shared';
import { ReviewPage } from '@/components/review';
import { Facts } from '@/components/ui';

interface Item { id: string; note: string | null; createdAt: string; teamName: string; sportName: string; memberName: string; membershipNo: string; birthDate: string; ageGroupMatches: boolean; activePlayers: number; capacity: number; guardianConsent: boolean }

export default function Registrations() {
  return (
    <ReviewPage<Item> title="Team registrations" intro="Approving adds the player to the team. A full team cannot take more players." path="/admin/registrations" name={(r) => `${r.memberName}, ${r.teamName}`}>
      {(r) => (
        <>
          <div className="row"><h2>{r.memberName}</h2>{r.ageGroupMatches ? null : <span className="chip wait">Outside the age group</span>}{r.activePlayers >= r.capacity ? <span className="chip bad">Team is full</span> : null}</div>
          <Facts items={[['Team', `${r.teamName} (${r.activePlayers} of ${r.capacity} players)`], ['Member ID', r.membershipNo], ['Born', fmtDate(r.birthDate)], ['Guardian consent', r.guardianConsent ? 'Given' : 'Not needed or not given'], ['Sent', fmtDate(ymdOf(r.createdAt))], ...(r.note ? [['Note', r.note] as [string, string]] : [])]} />
        </>
      )}
    </ReviewPage>
  );
}
