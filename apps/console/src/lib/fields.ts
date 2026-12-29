export interface FieldSpec {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'area' | 'lines' | 'select' | 'check';
  options?: [string, string][];
}

/** What the API returned, as form text. */
export function toText(fields: FieldSpec[], item: Record<string, unknown>) {
  return Object.fromEntries(
    fields.map(({ name, type }) => {
      const v = item[name];
      if (type === 'check') return [name, v === true];
      if (type === 'lines') return [name, ((v as string[] | null) ?? []).join('\n')];
      if (type === 'date') return [name, v ? String(v).slice(0, 10) : ''];
      return [name, v == null ? '' : String(v)];
    }),
  ) as Record<string, string | boolean>;
}

/** Form text as the API wants it. An empty field is left out, so optional ones stay empty. */
export function toBody(fields: FieldSpec[], values: Record<string, string | boolean>) {
  return Object.fromEntries(
    fields.map(({ name, type }) => {
      const v = values[name];
      if (type === 'check') return [name, v === true];
      const text = String(v ?? '').trim();
      if (type === 'lines') return [name, lines(text)];
      if (text === '') return [name, undefined];
      return [name, type === 'number' ? Number(text) : text];
    }),
  );
}

export const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

/** A scanner gives the pass itself or the shared link that ends with it. */
export const passToken = (text: string) => decodeURIComponent(text.trim().split(/[?#]/)[0]!.replace(/\/+$/, '').split('/').pop() ?? '');
