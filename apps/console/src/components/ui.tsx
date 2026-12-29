'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import React, { useEffect, useRef } from 'react';
import { errorText } from '@/lib/api';

export function Load<T>({ q, children }: { q: UseQueryResult<T>; children: (data: T) => React.ReactNode }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.isError) return <div className="card empty" role="alert"><p className="error">{errorText(q.error)}</p><button className="secondary" onClick={() => void q.refetch()}>Try again</button></div>;
  return <div className="card empty" aria-busy="true"><p className="muted">Loading…</p></div>;
}

export const Empty = ({ children }: { children: React.ReactNode }) => <div className="card empty"><p className="muted">{children}</p></div>;
export const Problem = ({ error }: { error: unknown }) => (error ? <p className="error" role="alert">{errorText(error)}</p> : null);

export function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return <dl className="facts">{items.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>;
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}>
      <div className="row between" style={{ marginBottom: 16 }}><h2>{title}</h2><button type="button" className="link" onClick={onClose}>Close</button></div>
      {children}
    </dialog>
  );
}
