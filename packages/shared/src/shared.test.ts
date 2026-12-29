import { describe, expect, it } from 'vitest';
import {
  addMonths, ageOn, fmtRange, fmtSpan, NewPasswordSchema, ordinal, SaveAnalyticsSchema,
  SWITCH_DOCUMENTS, SwitchMembershipSchema, weekStart, ymdOf, zonedToUtc, DaySchema,
} from './index';

describe('club time', () => {
  it('converts the Cairo clock in winter and in summer time', () => {
    expect(zonedToUtc('2026-12-05', 10).toISOString()).toBe('2026-12-05T08:00:00.000Z');
    expect(zonedToUtc('2026-07-05', 10).toISOString()).toBe('2026-07-05T07:00:00.000Z');
  });
  it('uses the club day, not the UTC day', () => {
    expect(ymdOf('2026-12-05T22:30:00Z')).toBe('2026-12-06');
  });
  it('starts the week on Saturday', () => {
    expect(weekStart('2026-12-11')).toBe('2026-12-05');
    expect(weekStart('2026-12-05')).toBe('2026-12-05');
  });
  it('counts completed years', () => {
    expect(ageOn('2005-12-30', '2026-12-29')).toBe(20);
    expect(ageOn('2005-12-29', '2026-12-29')).toBe(21);
  });
  it('keeps month ends', () => expect(addMonths('2027-01-31', 1)).toBe('2027-02-28'));
  it('formats ranges like the design', () => {
    expect(fmtRange('2026-12-05T08:00:00Z', '2026-12-05T10:00:00Z')).toBe('10:00 AM – 12:00 PM');
    expect(fmtRange('2026-12-05T15:00:00Z', '2026-12-05T16:30:00Z')).toBe('5:00 – 6:30 PM');
    expect(fmtSpan('2026-12-05', '2026-12-11')).toBe('5 – 11 December');
  });
  it('writes ordinals', () => expect([1, 2, 3, 4, 11, 22].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '22nd']));
});

describe('schemas', () => {
  it('applies the password rules shown on sign up', () => {
    expect(NewPasswordSchema.safeParse('password').success).toBe(false);
    expect(NewPasswordSchema.safeParse('Password123!').success).toBe(true);
  });
  it('rejects dates that do not exist', () => expect(DaySchema.safeParse('2026-02-31').success).toBe(false));
  it('needs eight different documents', () => {
    const doc = (type: string) => ({ type, fileKey: 'k', fileName: 'a.pdf', mimeType: 'application/pdf', sizeBytes: 10 });
    expect(SwitchMembershipSchema.safeParse({ documents: SWITCH_DOCUMENTS.map(doc), confirmed: true }).success).toBe(true);
    expect(SwitchMembershipSchema.safeParse({ documents: Array(8).fill(doc('NATIONAL_ID_FRONT')), confirmed: true }).success).toBe(false);
  });
  it('rejects more made shots than attempts', () => {
    const shot = { made: 3, attempts: 2 };
    const r = SaveAnalyticsSchema.safeParse({
      matchId: 'm', rating: { effort: 4, skill: 4, teamwork: 5 },
      stats: { minutes: 1, points: 1, rebounds: 1, assists: 1, steals: 1, turnovers: 1, fieldGoals: shot, threePointers: shot, freeThrows: shot },
    });
    expect(r.success).toBe(false);
  });
});
