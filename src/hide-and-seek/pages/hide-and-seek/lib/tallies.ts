/** How often a page tells how its round goes, each telling a look at the revenants. */
export const LOOKS_A_SECOND = 10;

/** The looks `taken` at the revenants, and those of them with two or more in sight. */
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
