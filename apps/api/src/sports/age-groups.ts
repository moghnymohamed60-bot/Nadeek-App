interface AgeGroup {
  season: string;
  minAge: number | null;
  maxAge: number | null;
}

/** Egyptian age groups go by birth year: Under 16 in 2026/27 means born 2010 or 2011. */
export function bornBetween(team: AgeGroup): { from: number; to: number } | null {
  const year = Number(team.season.slice(0, 4));
  if (!year || team.minAge === null || team.maxAge === null) return null;
  return { from: year - team.maxAge, to: year - team.minAge };
}

export function teamFits(team: AgeGroup, birthDate: Date): boolean {
  const range = bornBetween(team);
  const born = birthDate.getUTCFullYear();
  return !range || (born >= range.from && born <= range.to);
}
