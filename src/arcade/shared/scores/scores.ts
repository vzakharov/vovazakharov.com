/** What a player signs a score with, of these. */
export const INITIALS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.!';

/** How many of them a score is signed with. */
export const SIGNED_WITH = 3;

/** How many scores a machine's table has. */
export const LISTED = 8;

export type WithScore = { score: number };

/** A score on a machine's table, and whose it is by their initials. */
export type Row = WithScore & { who: string };

/** The best of `rows`, as many as a table has, the best first; of two alike the earlier. */
export const ranked = <Scored extends Row>(rows: readonly Scored[]): Scored[] =>
  rows.toSorted((one, other) => other.score - one.score).slice(0, LISTED);
