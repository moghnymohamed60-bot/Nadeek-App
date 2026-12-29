'use client';

import { fmtDate } from '@sportex/shared';
import jsQR from 'jsqr';
import { useEffect, useRef, useState } from 'react';
import { Facts, Problem } from '@/components/ui';
import { api, useSend } from '@/lib/api';
import { passToken } from '@/lib/fields';

interface Visitor { refCode: string; visitorName: string; visitorNameAr: string | null; visitDate: string; memberName: string; visitorAge: number; membershipNo: string }

/** Reads QR codes from the camera until it finds one. */
function Camera({ onCode }: { onCode: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(onCode);
  found.current = onCode;
  const [problem, setProblem] = useState(false);
  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let over = false;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    const look = () => {
      const v = video.current;
      if (!v?.videoWidth) return;
      const scale = Math.min(1, 640 / v.videoWidth);
      canvas.width = v.videoWidth * scale;
      canvas.height = v.videoHeight * scale;
      context.drawImage(v, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(image.data, image.width, image.height);
      if (code?.data && !over) { over = true; clearInterval(timer); found.current(code.data); }
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (over) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.current!.srcObject = stream;
        await video.current!.play();
        timer = setInterval(look, 200);
      } catch { if (!over) setProblem(true); }
    })();
    return () => { over = true; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return problem ? <p className="error" role="alert">The camera is not available. Type the code instead.</p> : <video ref={video} muted playsInline aria-label="Camera" />;
}

export default function Gate() {
  const [text, setText] = useState('');
  const [camera, setCamera] = useState(false);
  const [entered, setEntered] = useState<Visitor | null>(null);
  const token = useRef('');
  const check = useSend((t: string) => { token.current = passToken(t); return api.post<Visitor>('/visitors/gate/check', { token: token.current }); });
  const admit = useSend(() => api.post<Visitor>('/visitors/gate/admit', { token: token.current }), (v) => { setEntered(v); check.reset(); setText(''); });
  const start = (value: string) => { setCamera(false); setEntered(null); admit.reset(); check.mutate(value); };
  const v = check.data;
  return (
    <>
      <div><h1>Gate</h1><p className="muted">Scan the visitor’s QR code. Each pass works once, on its own day.</p></div>
      {entered ? <p className="done" role="status">{`${entered.visitorName} may enter. The member was notified.`}</p> : null}
      {v ? (
        <section className="card" aria-label="Visitor">
          <span className="chip ok" style={{ justifySelf: 'start' }}>Valid pass</span>
          <div><h2>{v.visitorName}</h2>{v.visitorNameAr ? <p lang="ar">{v.visitorNameAr}</p> : null}</div>
          <Facts items={[['Age', v.visitorAge], ['Visit date', fmtDate(v.visitDate)], ['Invited by', `${v.memberName} (${v.membershipNo})`], ['Request', v.refCode]]} />
          <Problem error={admit.error} />
          <div className="row"><button disabled={admit.isPending} onClick={() => admit.mutate(undefined)}>Allow entry</button><button className="secondary" onClick={() => { check.reset(); setText(''); }}>Cancel</button></div>
        </section>
      ) : (
        <section className="card">
          {camera ? <Camera onCode={start} /> : null}
          {check.error ? <div className="card" style={{ background: 'var(--redTint)' }}><h2 className="error">Do not let in</h2><Problem error={check.error} /></div> : null}
          <button type="button" className={camera ? 'secondary' : ''} onClick={() => { check.reset(); setCamera(!camera); }}>{camera ? 'Stop the camera' : 'Scan with the camera'}</button>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) start(text); }}>
            <label className="grow">Or use a hand scanner, or paste the pass<input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} name="token" /></label>
            <button className="secondary" style={{ alignSelf: 'end' }} disabled={!text.trim() || check.isPending}>Check pass</button>
          </form>
        </section>
      )}
    </>
  );
}
