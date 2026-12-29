'use client';

import React, { useState } from 'react';
import type { z } from 'zod';
import { api, useApi, useSend } from '@/lib/api';
import { toBody, toText } from '@/lib/fields';
import type { FieldSpec } from '@/lib/fields';
import { Dialog, Empty, Load, Problem } from './ui';

/** A list the admin can add to and edit. The same rules as the API check the form. */
export function ManagePage<T extends { id: string }>({
  title, intro, listPath, savePath, add, schema, fields, blank, note, children,
}: {
  title: string;
  intro: string;
  listPath: string;
  savePath: string;
  add: string;
  schema: z.ZodType;
  fields: FieldSpec[];
  blank: Record<string, unknown>;
  note?: string;
  children: (item: T) => React.ReactNode;
}) {
  const q = useApi<{ items: T[] }>(listPath);
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isNew = editing === 'new';
  const send = useSend((body: unknown) => (isNew ? api.post(savePath, body) : api.put(`${savePath}/${(editing as T).id}`, body)), () => setEditing(null));
  const open = (item: T | 'new') => {
    send.reset();
    setErrors({});
    setValues(toText(fields, item === 'new' ? blank : (item as Record<string, unknown>)));
    setEditing(item);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const checked = schema.safeParse(toBody(fields, values));
    if (checked.success) { setErrors({}); send.mutate(checked.data); }
    else setErrors(Object.fromEntries(checked.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()));
  };
  return (
    <>
      <div className="row between"><div><h1>{title}</h1><p className="muted">{intro}</p></div><button onClick={() => open('new')}>{add}</button></div>
      <Load q={q}>
        {({ items }) => items.length ? items.map((item) => (
          <article key={item.id} className="card"><div className="row between"><div className="grow">{children(item)}</div><button className="secondary" onClick={() => open(item)}>Edit</button></div></article>
        )) : <Empty>Nothing here yet.</Empty>}
      </Load>
      {editing ? (
        <Dialog title={isNew ? add : `Edit ${title.toLowerCase()}`} onClose={() => setEditing(null)}>
          <form onSubmit={submit} noValidate>
            <div className="grid">
              {fields.map((f) => {
                const set = (v: string | boolean) => setValues({ ...values, [f.name]: v });
                const value = values[f.name];
                const wide = f.type === 'area' || f.type === 'lines' ? 'wide' : undefined;
                if (f.type === 'check') return <label key={f.name} className="check"><input type="checkbox" checked={value === true} onChange={(e) => set(e.target.checked)} />{f.label}</label>;
                const common = { value: String(value ?? ''), 'aria-invalid': !!errors[f.name], name: f.name, onChange: (e: { target: { value: string } }) => set(e.target.value) };
                return (
                  <label key={f.name} className={wide}>
                    {f.label}
                    {f.type === 'select' ? <select {...common}>{f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                      : wide ? <textarea {...common} />
                      : <input {...common} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} />}
                    {errors[f.name] ? <span className="error">{errors[f.name]}</span> : null}
                  </label>
                );
              })}
            </div>
            {isNew && note ? <p className="muted">{note}</p> : null}
            <Problem error={send.error} />
            <button disabled={send.isPending}>Save</button>
          </form>
        </Dialog>
      ) : null}
    </>
  );
}
