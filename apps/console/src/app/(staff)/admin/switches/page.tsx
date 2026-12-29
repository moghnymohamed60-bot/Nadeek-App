'use client';

import { fmtDate, ymdOf } from '@sportex/shared';
import { useState } from 'react';
import { ReviewPage } from '@/components/review';
import { Dialog, Facts, Problem } from '@/components/ui';
import { openFile } from '@/lib/api';

interface Doc { id: string; type: string; fileName: string; mimeType: string; scanStatus: string }
interface Item { id: string; refCode: string; note: string | null; createdAt: string; memberName: string; membershipNo: string; age: number; documents: Doc[] }
const NAMES: Record<string, string> = {
  NATIONAL_ID_FRONT: 'Egyptian ID, front', NATIONAL_ID_BACK: 'Egyptian ID, back', BIRTH_CERTIFICATE: 'Birth certificate', BACHELORS_DEGREE: 'Bachelor’s degree',
  FATHER_ID_FRONT: 'Father’s ID, front', FATHER_ID_BACK: 'Father’s ID, back', MOTHER_ID_FRONT: 'Mother’s ID, front', MOTHER_ID_BACK: 'Mother’s ID, back',
};

export default function Switches() {
  const [shown, setShown] = useState<{ doc: Doc; url: string } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const open = async (doc: Doc) => {
    setError(null);
    try { setShown({ doc, url: await openFile(`/admin/documents/${doc.id}/content`) }); } catch (err) { setError(err); }
  };
  return (
    <>
      <ReviewPage<Item> title="Switch requests" intro="From affiliate to main membership. Open all 8 documents before you decide. Every document you open is logged." path="/admin/switches" name={(r) => r.memberName}>
        {(r) => (
          <>
            <h2>{r.memberName}</h2>
            <Facts items={[['Request', r.refCode], ['Member ID', r.membershipNo], ['Age', r.age], ['Sent', fmtDate(ymdOf(r.createdAt))], ...(r.note ? [['Note', r.note] as [string, string]] : [])]} />
            <div className="row">{r.documents.map((d) => <button key={d.id} className="secondary" disabled={d.scanStatus !== 'CLEAN'} title={d.fileName} onClick={() => void open(d)}>{NAMES[d.type] ?? d.type}{d.scanStatus === 'CLEAN' ? '' : ' (not scanned)'}</button>)}</div>
            <Problem error={error} />
          </>
        )}
      </ReviewPage>
      {shown ? (
        <Dialog title={NAMES[shown.doc.type] ?? 'Document'} onClose={() => { URL.revokeObjectURL(shown.url); setShown(null); }}>
          {shown.doc.mimeType === 'application/pdf' ? <iframe className="preview" src={shown.url} title={shown.doc.fileName} /> : <img className="preview" src={shown.url} alt={NAMES[shown.doc.type] ?? 'Document'} />}
        </Dialog>
      ) : null}
    </>
  );
}
