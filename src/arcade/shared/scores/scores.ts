/** How many scores a machine's table has room for. */
export const LISTED = 8;

export type WithScore = { score: number };

/** A score on a machine's table, and whose it is, as the glass says it. */
export type Row = WithScore & { who: string };

/** The best of `rows`, as many as a table has, the best first; of two alike the earlier. */
export const ranked = <Scored extends WithScore>(
  rows: readonly Scored[],
): Scored[] =>
  rows.toSorted((one, other) => other.score - one.score).slice(0, LISTED);

/** Whether `score` has a place on a table with `rows`: a free one, or that of one it beats. */
export const isListed = (rows: readonly WithScore[], score: number): boolean =>
  score > 0 && (rows.length < LISTED || rows.some((row) => row.score < score));
