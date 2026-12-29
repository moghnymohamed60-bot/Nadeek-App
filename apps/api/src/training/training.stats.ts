/** Pure training and league maths, shared by the member and coach screens. */
export interface MatchMetrics {
  rebounds: number;
  steals: number;
  turnovers: number;
  fieldGoals: { made: number; attempts: number };
  threePointers: { made: number; attempts: number };
  freeThrows: { made: number; attempts: number };
  rating: CoachRating;
}
export interface CoachRating {
  effort: number;
  skill: number;
  teamwork: number;
}
export interface StatRow {
  day: string;
  ratingPercent: number | null;
  assists: number;
  metrics: MatchMetrics | null;
}

const average = (values: number[]) =>
  values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export const ratingPercent = (r: CoachRating) =>
  Math.round(((r.effort + r.skill + r.teamwork) / 15) * 100);

/** Excused sessions, such as a medical hold, do not count against the player. */
export function attendanceOf(rows: { status: string }[]) {
  const counted = rows.filter((r) => r.status !== 'EXCUSED');
  const attended = counted.filter((r) => r.status !== 'ABSENT').length;
  return {
    attended,
    total: counted.length,
    percent: counted.length === 0 ? null : Math.round((attended / counted.length) * 100),
  };
}

export function averageRating(rows: StatRow[]): number | null {
  const mean = average(rows.flatMap((r) => (r.ratingPercent === null ? [] : [r.ratingPercent])));
  return mean === null ? null : Math.round(mean);
}

const SKILLS: Record<string, (r: StatRow & { metrics: MatchMetrics }) => number> = {
  Attacking: (r) => r.metrics.rating.skill * 20,
  Defending: (r) => 60 + 3 * r.metrics.rebounds + 5 * r.metrics.steals,
  Passing: (r) =>
    r.assists + r.metrics.turnovers === 0 ? 50 : (100 * r.assists) / (r.assists + r.metrics.turnovers),
  Fitness: (r) => r.metrics.rating.effort * 20,
  Teamwork: (r) => r.metrics.rating.teamwork * 20,
};

/** The newest month with match numbers, compared with the month before it that has some. */
export function monthlyProgress(rows: StatRow[]) {
  const months = [...new Set(rows.map((r) => r.day.slice(0, 7)))].sort().reverse();
  const [current, previous] = months;
  const inMonth = (month?: string) => rows.filter((r) => month && r.day.startsWith(month));
  const now = averageRating(inMonth(current));
  const before = averageRating(inMonth(previous));
  const skillsOf = (month?: string) =>
    Object.entries(SKILLS).map(([name, score]) => {
      const usable = inMonth(month).filter((r): r is StatRow & { metrics: MatchMetrics } =>
        Boolean(r.metrics),
      );
      const mean = average(usable.map((r) => clamp(score(r))));
      return { name, value: mean === null ? null : Math.round(mean) };
    });
  const older = skillsOf(previous);
  return {
    month: current ?? null,
    previousMonth: previous ?? null,
    ratingChange: now !== null && before !== null ? now - before : null,
    skills: skillsOf(current).flatMap((s, i) =>
      s.value === null
        ? []
        : [
            {
              name: s.name,
              value: s.value,
              change: older[i].value === null ? null : s.value - older[i].value!,
            },
          ],
    ),
  };
}

// League table

export interface TableRow {
  teamName: string;
  teamId: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

/** Football gives 3 points for a win. Court sports give 2. */
export const winPoints = (sportSlug: string) => (sportSlug === 'football' ? 3 : 2);

/** Adds a score to a table row. sign -1 takes back a result that is being corrected. */
export function applyScore<T extends Omit<TableRow, 'teamName' | 'teamId'>>(
  row: T,
  scored: number,
  conceded: number,
  pointsForWin: number,
  sign: 1 | -1 = 1,
): T {
  const won = scored > conceded ? 1 : 0;
  const drawn = scored === conceded ? 1 : 0;
  return {
    ...row,
    played: row.played + sign,
    won: row.won + sign * won,
    drawn: row.drawn + sign * drawn,
    lost: row.lost + sign * (1 - won - drawn),
    goalsFor: row.goalsFor + sign * scored,
    goalsAgainst: row.goalsAgainst + sign * conceded,
    points: row.points + sign * (won * pointsForWin + drawn),
  };
}

export function sortTable<T extends TableRow>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
      b.goalsFor - a.goalsFor ||
      a.teamName.localeCompare(b.teamName),
  );
}

/** Where the club's team stands and how far away its neighbours are. */
export function positionOf(rows: TableRow[], teamId: string) {
  const table = sortTable(rows);
  const index = table.findIndex((r) => r.teamId === teamId);
  if (index < 0) return null;
  const me = table[index];
  return {
    place: index + 1,
    teams: table.length,
    won: me.won,
    drawn: me.drawn,
    lost: me.lost,
    points: me.points,
    scored: me.goalsFor,
    conceded: me.goalsAgainst,
    difference: me.goalsFor - me.goalsAgainst,
    behindNext: index > 0 ? table[index - 1].points - me.points : null,
    aheadOfNext: index < table.length - 1 ? me.points - table[index + 1].points : null,
    leader: { name: table[0].teamName, points: table[0].points },
  };
}
