'use client';

import { addDays, fmtDate, fmtTime, RecoverySections, SavePlanSchema, ymdOf } from '@sportex/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { ClearanceDialog } from '@/components/clearance';
import { Facts, Load, Problem } from '@/components/ui';
import { api, useApi, useSend } from '@/lib/api';
import { lines } from '@/lib/fields';

interface Question { id: string; question: string; answer: string | null; createdAt: string }
interface Case {
  id: string; status: string; playerId: string; playerName: string; birthDate: string; age: number; teamName: string; onHold: boolean; diagnosis: string | null;
  report: { bodyArea: string; side: string; painLevel: number; description: string; occurredAt: string; sessionTitle: string | null; coachName: string };
  plan: { id: string; sections: RecoverySections; nextCheckupAt: string | null; sentAt: string | null; confirmedAt: string | null } | null;
  questions: Question[];
}
type Step = { title: string; from: string; to: string };
type Task = { key: string; title: string; detail: string; times: string; from: string };

const localInput = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const newKey = () => crypto.randomUUID().slice(0, 8);

function Answer({ q }: { q: Question }) {
  const [text, setText] = useState('');
  const send = useSend(() => api.post(`/doctor/questions/${q.id}/answer`, { answer: text }));
  return (
    <div className="card">
      <div><h3>{q.question}</h3><small>{`${fmtDate(ymdOf(q.createdAt))}, ${fmtTime(q.createdAt)}`}</small></div>
      {q.answer ? <p>{q.answer}</p> : (
        <form onSubmit={(e) => { e.preventDefault(); send.mutate(undefined); }} style={{ display: 'grid', gap: 12 }}>
          <label>Your answer<textarea value={text} onChange={(e) => setText(e.target.value)} minLength={2} maxLength={2000} required /></label>
          <Problem error={send.error} />
          <button disabled={send.isPending}>Send answer</button>
        </form>
      )}
    </div>
  );
}

function PlanForm({ c }: { c: Case }) {
  const s = c.plan?.sections;
  const today = ymdOf(new Date());
  const [f, setF] = useState({
    diagnosis: c.diagnosis ?? '', headline: s?.headline ?? '', simple: s?.simple ?? '', severity: s?.severity ?? 'Mild', startDate: s?.startDate ?? today, returnDate: s?.returnDate ?? addDays(today, 14),
    checkupPlace: s?.checkupPlace ?? 'Club medical room', nextCheckupAt: localInput(c.plan?.nextCheckupAt ?? null),
    youCan: (s?.youCan ?? []).join('\n'), avoid: (s?.avoid ?? []).join('\n'), warnings: (s?.warnings ?? []).join('\n'),
  });
  const [steps, setSteps] = useState<Step[]>(() => s?.roadmap.map((r) => ({ ...r, to: r.to ?? '' })) ?? [{ title: 'Rest & protect', from: today, to: '' }]);
  const [tasks, setTasks] = useState<Task[]>(() => s?.checklist.map((t) => ({ ...t, times: String(t.times), from: t.from ?? '' })) ?? [{ key: newKey(), title: '', detail: '', times: '1', from: '' }]);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<'draft' | 'sent' | null>(null);
  const send = useSend((body: { send: boolean }) => api.post(`/doctor/cases/${c.id}/plan`, body));
  const save = (now: boolean) => {
    setSent(null);
    const checked = SavePlanSchema.safeParse({
      diagnosis: f.diagnosis, send: now, nextCheckupAt: f.nextCheckupAt ? new Date(f.nextCheckupAt).toISOString() : undefined,
      sections: {
        headline: f.headline, simple: f.simple, severity: f.severity, startDate: f.startDate, returnDate: f.returnDate, checkupPlace: f.checkupPlace,
        youCan: lines(f.youCan), avoid: lines(f.avoid), warnings: lines(f.warnings),
        roadmap: steps.map((r) => ({ title: r.title, from: r.from, to: r.to || undefined })),
        checklist: tasks.map((t) => ({ key: t.key, title: t.title, detail: t.detail, times: Number(t.times), from: t.from || undefined })),
      },
    });
    if (!checked.success) { setProblem('Fill in every field of the plan. The explanation, the steps and the tasks cannot be empty.'); return; }
    setProblem(null);
    send.mutate(checked.data, { onSuccess: () => setSent(now ? 'sent' : 'draft') });
  };
  const text = (name: keyof typeof f, label: string, type: 'text' | 'date' | 'datetime-local' | 'area' = 'text') => (
    <label className={type === 'area' ? 'wide' : undefined}>{label}{type === 'area' ? <textarea name={name} value={f[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} /> : <input name={name} type={type} value={f[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} />}</label>
  );
  const step = (i: number, v: Partial<Step>) => setSteps(steps.map((r, n) => (n === i ? { ...r, ...v } : r)));
  const task = (i: number, v: Partial<Task>) => setTasks(tasks.map((t, n) => (n === i ? { ...t, ...v } : t)));
  return (
    <form className="card" onSubmit={(e: FormEvent) => { e.preventDefault(); save(true); }}>
      <div className="row between"><h2>Recovery plan</h2>{c.plan ? <span className={`chip ${c.plan.confirmedAt ? 'ok' : 'wait'}`}>{!c.plan.sentAt ? 'Draft' : c.plan.confirmedAt ? 'Read and confirmed' : 'Sent, not confirmed yet'}</span> : null}</div>
      <div className="grid">
        {text('diagnosis', 'Diagnosis')}{text('headline', 'Short message to the player')}
        <label>How serious<select value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}>{[...new Set(['Mild', 'Moderate', 'Serious', f.severity])].map((x) => <option key={x}>{x}</option>)}</select></label>
        {text('startDate', 'Starts', 'date')}{text('returnDate', 'Expected return', 'date')}{text('nextCheckupAt', 'Next check-up (optional)', 'datetime-local')}{text('checkupPlace', 'Check-up place')}
        {text('simple', 'Explain it in simple words', 'area')}
      </div>
      <h3>Steps back to training</h3>
      {steps.map((r, i) => (
        <div key={i} className="row"><label className="grow">Step<input value={r.title} onChange={(e) => step(i, { title: e.target.value })} /></label><label>From<input type="date" value={r.from} onChange={(e) => step(i, { from: e.target.value })} /></label><label>To (optional)<input type="date" value={r.to} onChange={(e) => step(i, { to: e.target.value })} /></label>{steps.length > 1 ? <button type="button" className="link" onClick={() => setSteps(steps.filter((_, n) => n !== i))}>Remove</button> : null}</div>
      ))}
      {steps.length < 8 ? <button type="button" className="secondary" onClick={() => setSteps([...steps, { title: '', from: steps.at(-1)?.to || today, to: '' }])}>Add a step</button> : null}
      <h3>Daily tasks</h3>
      {tasks.map((t, i) => (
        <div key={t.key} className="row"><label className="grow">Task<input name={`task-${i}`} value={t.title} onChange={(e) => task(i, { title: e.target.value })} /></label><label className="grow">How<input name={`how-${i}`} value={t.detail} onChange={(e) => task(i, { detail: e.target.value })} /></label><label>Times a day<select value={t.times} onChange={(e) => task(i, { times: e.target.value })}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label><label>Starts (optional)<input type="date" value={t.from} onChange={(e) => task(i, { from: e.target.value })} /></label>{tasks.length > 1 ? <button type="button" className="link" onClick={() => setTasks(tasks.filter((_, n) => n !== i))}>Remove</button> : null}</div>
      ))}
      {tasks.length < 15 ? <button type="button" className="secondary" onClick={() => setTasks([...tasks, { key: newKey(), title: '', detail: '', times: '1', from: '' }])}>Add a task</button> : null}
      <div className="grid">{text('youCan', 'You can (one per line)', 'area')}{text('avoid', 'Avoid (one per line)', 'area')}{text('warnings', 'Call the doctor if (one per line)', 'area')}</div>
      {problem ? <p className="error" role="alert">{problem}</p> : <Problem error={send.error} />}
      {sent ? <p className="done" role="status">{sent === 'sent' ? 'The plan was sent. The player was notified.' : 'Draft saved. The player does not see it yet.'}</p> : null}
      <div className="row"><button disabled={send.isPending}>{c.plan?.sentAt ? 'Send the new version' : 'Send to the player'}</button><button type="button" className="secondary" disabled={send.isPending} onClick={() => save(false)}>Save draft</button></div>
    </form>
  );
}

export default function CasePage() {
  const { id } = useParams<{ id: string }>();
  const q = useApi<Case>(`/doctor/cases/${id}`);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Link href="/doctor">Back to the inbox</Link>
      <Load q={q}>
        {(c) => (
          <>
            <div className="row between">
              <div><div className="row"><h1>{c.playerName}</h1><span className={`chip ${c.onHold ? 'bad' : 'ok'}`}>{c.onHold ? 'Medical hold' : 'Cleared'}</span></div><p className="muted">{`${c.teamName} • born ${fmtDate(c.birthDate)} • age ${c.age}`}</p></div>
              <button className={c.onHold ? '' : 'dangerSoft'} onClick={() => setAsking(true)}>{c.onHold ? 'Clear to train' : 'Put on hold'}</button>
            </div>
            <section className="card">
              <h2>Coach’s report</h2>
              <p>{c.report.description}</p>
              <Facts items={[['Where', c.report.side === 'Both' ? c.report.bodyArea : `${c.report.bodyArea}, ${c.report.side.toLowerCase()}`], ['Pain', `${c.report.painLevel} of 10`], ['When', `${fmtDate(ymdOf(c.report.occurredAt))}, ${fmtTime(c.report.occurredAt)}`], ['During', c.report.sessionTitle ?? 'Not said'], ['Coach', c.report.coachName]]} />
            </section>
            {c.questions.length ? <section style={{ display: 'grid', gap: 12 }}><h2>Questions from the family</h2>{c.questions.map((x) => <Answer key={x.id} q={x} />)}</section> : null}
            {c.status === 'CLEARED' ? <section className="card"><h2>{c.diagnosis ?? 'Case closed'}</h2><p className="muted">This case is closed. A new injury opens a new case.</p></section> : <PlanForm c={c} />}
            {asking ? <ClearanceDialog playerId={c.playerId} name={c.playerName} held={c.onHold} onClose={() => setAsking(false)} /> : null}
          </>
        )}
      </Load>
    </>
  );
}
