'use client';

import { useState } from 'react';
import { api, useSend } from '@/lib/api';
import { Dialog, Problem } from './ui';

export function ClearanceDialog({ playerId, name, held, onClose }: { playerId: string; name: string; held: boolean; onClose: () => void }) {
  const [note, setNote] = useState('');
  const send = useSend(() => api.post(`/doctor/players/${playerId}/clearance`, { status: held ? 'CLEARED' : 'MEDICAL_HOLD', note: note.trim() || undefined }), onClose);
  return (
    <Dialog title={held ? `Clear ${name} to train` : `Put ${name} on medical hold`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); send.mutate(undefined); }}>
        <p>{held ? 'This closes the open cases. The player and the coach are told at once.' : 'The player stops training until you clear them. The player and the coach are told at once.'}</p>
        <label>Private medical note (optional)<textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} /></label>
        <Problem error={send.error} />
        <button className={held ? '' : 'danger'} disabled={send.isPending}>{held ? 'Clear to train' : 'Put on medical hold'}</button>
      </form>
    </Dialog>
  );
}
