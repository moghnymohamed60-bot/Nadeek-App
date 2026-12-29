import { describe, expect, it } from 'vitest';
import { bornBetween, teamFits } from '../sports/age-groups';
import { minutesOf } from '../trips/trips.module';
import { passProblem } from './visitors.module';

const now = new Date('2026-12-12T09:00:00Z');
const pass = { scannedAt: null, expiresAt: new Date('2026-12-12T22:00:00Z') };
const invite = { status: 'APPROVED', visitDate: new Date('2026-12-12T00:00:00Z') };
const code = (p: Partial<typeof pass> | { scannedAt: Date }, i: Partial<typeof invite>, today = '2026-12-12') =>
  passProblem({ ...pass, ...p }, { ...invite, ...i }, today, now)?.code ?? null;

describe('visitor pass', () => {
  it('opens the gate once, on the day of the visit', () => {
    expect(code({}, {})).toBeNull();
    expect(code({ scannedAt: now }, { status: 'COMPLETED' })).toBe('QR_USED');
    expect(code({}, {}, '2026-12-11')).toBe('QR_WRONG_DAY');
    expect(code({}, {}, '2026-12-13')).toBe('QR_WRONG_DAY');
    expect(code({ expiresAt: new Date('2026-12-12T08:00:00Z') }, {})).toBe('QR_WRONG_DAY');
  });

  it('refuses a cancelled or unapproved invitation', () => {
    expect(code({}, { status: 'CANCELLED' })).toBe('QR_CANCELLED');
    expect(code({}, { status: 'PENDING' })).toBe('QR_INVALID');
    expect(code({}, { status: 'REJECTED' })).toBe('QR_INVALID');
  });
});

describe('age groups', () => {
  const u16 = { season: '2026/27', minAge: 15, maxAge: 16 };
  it('goes by birth year', () => {
    expect(bornBetween(u16)).toEqual({ from: 2010, to: 2011 });
    expect(teamFits(u16, new Date('2010-01-01'))).toBe(true);
    expect(teamFits(u16, new Date('2011-12-31'))).toBe(true);
    expect(teamFits(u16, new Date('2009-12-31'))).toBe(false);
  });
});

it('reads departure times', () => {
  expect(minutesOf('7:00 AM')).toBe(420);
  expect(minutesOf('12:30 PM')).toBe(750);
  expect(minutesOf('12:05 AM')).toBe(5);
  expect(minutesOf('21:30')).toBe(1290);
});
