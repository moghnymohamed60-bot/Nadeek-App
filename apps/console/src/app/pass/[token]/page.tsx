'use client';

import { fmtLong } from '@sportex/shared';
import { useParams } from 'next/navigation';
import { create } from 'qrcode';
import { Load } from '@/components/ui';
import { useApi } from '@/lib/api';

interface Pass { refCode: string; visitorName: string; visitorNameAr: string | null; visitDate: string; memberName: string; clubName: string; valid: boolean; problem: { message: string } | null }

function Qr({ value }: { value: string }) {
  const { size, data } = create(value, { errorCorrectionLevel: 'M' }).modules;
  let path = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) path += `M${x} ${y}h1v1h-1z`;
  return <svg viewBox={`-2 -2 ${size + 4} ${size + 4}`} role="img" aria-label="QR pass"><path d={path} /></svg>;
}

/** The page behind "Share link". The visitor opens it without an account. */
export default function PassPage() {
  const token = decodeURIComponent(useParams<{ token: string }>().token);
  const q = useApi<Pass>(`/visitors/pass/${encodeURIComponent(token)}`);
  return (
    <div className="center">
      <Load q={q}>
        {(p) => (
          <div className="card narrow pass">
            <img src="/logo.svg" alt="Sportex" width={130} height={31} />
            <h1>Visitor pass</h1>
            <p className="muted">{p.clubName}</p>
            {p.valid ? <Qr value={token} /> : <p className="error" role="alert">{p.problem?.message}</p>}
            <div><h2>{p.visitorName}</h2>{p.visitorNameAr ? <p lang="ar">{p.visitorNameAr}</p> : null}</div>
            <p><b>{`Valid only on ${fmtLong(p.visitDate)}`}</b></p>
            <small>{`Invited by ${p.memberName} • ${p.refCode}`}</small>
          </div>
        )}
      </Load>
    </div>
  );
}
