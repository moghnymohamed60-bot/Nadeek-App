import { ageOn, dayParts, fmtDay, fmtShort, ymd, ymdOf } from '@sportex/shared';
import { tr } from '@sportex/ui';

export * from '@sportex/shared';

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** "Ahmed, Mona and Salma" */
export function joinNames(names: string[]) {
  if (names.length < 2) return names[0] ?? '';
  return tr('{names} and {last}', { names: names.slice(0, -1).join(', '), last: names[names.length - 1]! });
}

export const memberType = (type: string) => (type === 'MAIN' ? tr('Main member') : tr('Affiliate member'));

export function relationLabel(relation: string | null, gender?: string | null) {
  const f = gender === 'FEMALE';
  switch (relation) {
    case 'PARENT': return f ? tr('Mother') : tr('Father');
    case 'CHILD': return f ? tr('Daughter') : tr('Son');
    case 'SIBLING': return f ? tr('Sister') : tr('Brother');
    case 'SPOUSE': return f ? tr('Wife') : tr('Husband');
    default: return tr('You');
  }
}

/** "Just now", "3 h ago", "Yesterday" or "1 Dec" */
export function ago(at: string) {
  const minutes = Math.floor((Date.now() - new Date(at).getTime()) / 60_000);
  if (minutes < 1) return tr('Just now');
  if (minutes < 60) return tr('{n} min ago', { n: minutes });
  const today = ymdOf(new Date());
  const day = ymdOf(at);
  if (day === today) return tr('{n} h ago', { n: Math.floor(minutes / 60) });
  const days = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
  if (days === 1) return tr('Yesterday');
  return days < 7 ? tr('{n} days ago', { n: days }) : fmtShort(day);
}

/** "Today", "Tomorrow" or "Sun 6 Dec" */
export function dayName(day: string, today = ymdOf(new Date())) {
  const diff = Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);
  return diff === 0 ? tr('Today') : diff === 1 ? tr('Tomorrow') : fmtDay(day);
}

export const ageToday = (birth: string) => ageOn(birth, ymdOf(new Date()));
export const monthName = (month: string) => dayParts(`${month}-01`).month;
export const monthShort = (month: string) => dayParts(`${month}-01`).monthShort;
export const num = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `–${Math.abs(n)}` : '0');
export const hours = (n: number) => (n === 1 ? tr('1 hour') : tr('{n} hours', { n }));
export const dayOf = (v: string) => (v.length === 10 ? v : ymd(v));
export const dots = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join('  •  ');

/** Groups a list by a key and keeps the order. */
export function groupBy<V>(items: V[], key: (item: V) => string): [string, V[]][] {
  const groups = new Map<string, V[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return [...groups];
}
