/** The looks `taken` at the revenants, ten a second, and those of them with two or more in sight. */
export type Tally = { taken: number; two: number };

/** What is counted of the rounds played under each of the two rules. */
export type Tallies = Readonly<Record<'hides' | 'comes', Tally>>;

const NONE: Tally = { taken: 0, two: 0 };

export const NO_TALLIES: Tallies = { hides: NONE, comes: NONE };

/** `tallies` after one more look, with `inSight` revenants in it. */
export function counted(
  tallies: Tallies,
  rule: keyof Tallies,
  inSight: number,
): Tallies {
  const { taken, two } = tallies[rule];
  const next = { taken: taken + 1, two: two + (inSight > 1 ? 1 : 0) };
  return { ...tallies, [rule]: next };
}
