import { describe, expect, it } from 'vitest';
import {
  applyScore, attendanceOf, monthlyProgress, positionOf, ratingPercent, sortTable, TableRow, winPoints,
} from './training.stats';

const row = (teamName: string, over: Partial<TableRow> = {}): TableRow => ({
  teamName, teamId: null, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0,
  points: 0, ...over,
});

describe('league table', () => {
  it('adds a win, a draw and a loss', () => {
    expect(applyScore(row('A'), 70, 64, 2)).toMatchObject({ played: 1, won: 1, points: 2, goalsFor: 70, goalsAgainst: 64 });
    expect(applyScore(row('A'), 1, 1, 3)).toMatchObject({ drawn: 1, points: 1 });
    expect(applyScore(row('A'), 0, 2, 3)).toMatchObject({ lost: 1, points: 0 });
  });

  it('takes a corrected result back completely', () => {
    const before = row('A', { played: 10, won: 7, lost: 3, points: 14, goalsFor: 712, goalsAgainst: 648 });
    expect(applyScore(applyScore(before, 70, 64, 2), 70, 64, 2, -1)).toEqual(before);
  });

  it('gives 3 points for a football win and 2 on court', () => {
    expect(winPoints('football')).toBe(3);
    expect(winPoints('basketball')).toBe(2);
  });

  it('sorts by points, then difference, then scored', () => {
    const table = sortTable([
      row('C', { points: 4, goalsFor: 5, goalsAgainst: 5 }),
      row('B', { points: 4, goalsFor: 9, goalsAgainst: 5 }),
      row('A', { points: 6 }),
      row('D', { points: 4, goalsFor: 10, goalsAgainst: 6 }),
    ]);
    expect(table.map((r) => r.teamName)).toEqual(['A', 'D', 'B', 'C']);
  });

  it('says how far away the neighbours are', () => {
    const rows = [
      row('Ahly', { points: 17 }), row('Ittihad', { points: 15 }),
      row('Our team', { points: 14, teamId: 't' }), row('Zamalek', { points: 12 }),
    ];
    expect(positionOf(rows, 't')).toMatchObject({ place: 3, behindNext: 1, aheadOfNext: 2, leader: { name: 'Ahly', points: 17 } });
    expect(positionOf(rows, 'x')).toBeNull();
  });
});

describe('training numbers', () => {
  it('leaves excused sessions out of the attendance', () => {
    const rows = [...Array(47).fill('PRESENT'), ...Array(3).fill('ABSENT'), 'EXCUSED', 'EXCUSED'];
    expect(attendanceOf(rows.map((status) => ({ status })))).toEqual({ attended: 47, total: 50, percent: 94 });
    expect(attendanceOf([{ status: 'EXCUSED' }]).percent).toBeNull();
  });

  it('turns the three ratings into a percentage', () => {
    expect(ratingPercent({ effort: 5, skill: 5, teamwork: 5 })).toBe(100);
    expect(ratingPercent({ effort: 4, skill: 4, teamwork: 5 })).toBe(87);
  });

  it('compares the newest month with the one before', () => {
    const stat = (day: string, percent: number) => ({ day, ratingPercent: percent, assists: 0, metrics: null });
    const result = monthlyProgress([stat('2026-11-20', 80), stat('2026-12-04', 86)]);
    expect(result).toMatchObject({ month: '2026-12', previousMonth: '2026-11', ratingChange: 6 });
    expect(monthlyProgress([]).month).toBeNull();
  });
});
