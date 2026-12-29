import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hourRange, toggleHour } from './booking';
import { startsIn, toCount, withTeam } from './coach';
import { ago, dayName, dots, groupBy, joinNames, num, relationLabel, signed } from './format';
import { sportIcon } from './sports';

describe('choosing hours', () => {
  it('keeps one unbroken run', () => {
    expect(toggleHour([], 18)).toEqual([18]);
    expect(toggleHour([18], 19)).toEqual([18, 19]);
    expect(toggleHour([18], 17)).toEqual([17, 18]);
    expect(toggleHour([18], 21)).toEqual([21]);
    expect(toggleHour([17, 18, 19], 17)).toEqual([18, 19]);
    expect(toggleHour([17, 18, 19], 18)).toEqual([17]);
    expect(toggleHour([18], 18)).toEqual([]);
  });
  it('stops at five hours', () => expect(toggleHour([8, 9, 10, 11, 12], 13)).toEqual([13]));
  it('names the range', () => {
    expect(hourRange(15, 1)).toBe('3–4 PM');
    expect(hourRange(11, 2)).toBe('11 AM – 1 PM');
    expect(hourRange(23, 1)).toBe('11 PM – 12 AM');
  });
});

describe('coach helpers', () => {
  const now = Date.parse('2026-12-29T10:00:00Z');
  const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
  it('counts down to a session', () => {
    expect(startsIn(at(-5), now)).toEqual({ unit: 'now', n: 0 });
    expect(startsIn(at(45), now)).toEqual({ unit: 'min', n: 45 });
    expect(startsIn(at(180), now)).toEqual({ unit: 'h', n: 3 });
    expect(startsIn(at(720), now)).toBeNull();
  });
  it('reads a stat as a whole number', () => expect(['', '12', '-3', '9.5', '999'].map(toCount)).toEqual([0, 12, 3, 95, 200]));
  it('adds the chosen team to an address', () => {
    expect(withTeam('/coach/home')).toBe('/coach/home');
    expect(withTeam('/coach/home', 't')).toBe('/coach/home?teamId=t');
    expect(withTeam('/coach/plan?from=x', 't')).toBe('/coach/plan?from=x&teamId=t');
  });
});

describe('texts', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-29T15:00:00Z') }));
  afterEach(() => vi.useRealTimers());
  it('says how long ago', () => {
    expect(['2026-12-29T14:59:40Z', '2026-12-29T14:30:00Z', '2026-12-29T12:00:00Z', '2026-12-28T12:00:00Z', '2026-12-26T12:00:00Z', '2026-12-01T12:00:00Z'].map(ago))
      .toEqual(['Just now', '30 min ago', '3 h ago', 'Yesterday', '3 days ago', '1 Dec']);
  });
  it('names days, people and numbers', () => {
    expect(['2026-12-29', '2026-12-30'].map((d) => dayName(d))).toEqual(['Today', 'Tomorrow']);
    expect(joinNames(['Ahmed', 'Mona', 'Salma'])).toBe('Ahmed, Mona and Salma');
    expect(joinNames([])).toBe('');
    expect(relationLabel('PARENT', 'FEMALE')).toBe('Mother');
    expect([num(1234567), signed(-3), signed(4), signed(0)]).toEqual(['1,234,567', '–3', '+4', '0']);
    expect(dots('a', null, false, 'b')).toBe('a  •  b');
    expect(groupBy([1, 2, 3], (n) => (n % 2 ? 'odd' : 'even'))).toEqual([['odd', [1, 3]], ['even', [2]]]);
  });
  it('finds the picture of a sport', () => {
    expect(sportIcon('table-tennis')).toBe('tableTennis');
    expect(sportIcon('unknown-sport')).toBe('trophy');
  });
});
