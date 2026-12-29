import { CourtSchema } from '@sportex/shared';
import { expect, it } from 'vitest';
import { FieldSpec, passToken, toBody, toText } from './fields';

const fields: FieldSpec[] = [
  { name: 'name', label: '' }, { name: 'price', label: '', type: 'number' }, { name: 'day', label: '', type: 'date' },
  { name: 'items', label: '', type: 'lines' }, { name: 'on', label: '', type: 'check' }, { name: 'extra', label: '' },
];

it('turns an item into form text and back', () => {
  const item = { name: 'Court 1', price: 200, day: '2026-12-05T00:00:00.000Z', items: ['a', 'b'], on: true, extra: null };
  const text = toText(fields, item);
  expect(text).toEqual({ name: 'Court 1', price: '200', day: '2026-12-05', items: 'a\nb', on: true, extra: '' });
  expect(toBody(fields, text)).toEqual({ name: 'Court 1', price: 200, day: '2026-12-05', items: ['a', 'b'], on: true, extra: undefined });
});

it('lets the shared rules refuse an empty number', () => {
  expect(CourtSchema.safeParse(toBody([{ name: 'players', label: '', type: 'number' }], { players: '' })).success).toBe(false);
});

it('reads a pass from the code and from the shared link', () => {
  expect(passToken(' id.123.sig \n')).toBe('id.123.sig');
  expect(passToken('http://localhost:3000/pass/id.123.sig?x=1')).toBe('id.123.sig');
});
