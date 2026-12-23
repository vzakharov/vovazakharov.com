import { jumpOdds, PORTALS } from '@/cube/entities/world';

/** How many doors a being has the pick of at every stop, minutes waited for among them. */
const PICKS = 3;
/** Passes over the floors; the hopes stop moving well before. */
const PASSES = 80;

const FLOORS = Array.from(
  { length: PORTALS.last - PORTALS.first + 1 },
  (_, at) => PORTALS.first + at,
);

/** Jumps still ahead of a being on a floor, on average, by floor. */
type Hopes = ReadonlyMap<number, number>;

/**
 * The least of `PICKS` draws from `odds`, on average, each worth its floor's
 * hope or, where the door leads nowhere, `stays`.
 */
function leastOf(
  odds: ReadonlyArray<readonly [number, number]>,
  hopes: Hopes,
  stays: number,
): number {
  const draws = odds
    .map(([m, chance]) => ({ worth: hopes.get(m) ?? stays, chance }))
    .toSorted((a, b) => a.worth - b.worth);
  // The odds that every draw is worth more than those met so far.
  let above = 1;
  let left = 1;
  let mean = 0;
  for (const { worth, chance } of draws) {
    if (worth >= stays) break;
    left = Math.max(0, left - chance);
    const next = left ** PICKS;
    mean += (above - next) * worth;
    above = next;
  }
  return mean + above * stays;
}

function hopesFor(goal: number): Hopes {
  const odds = new Map(FLOORS.map((n) => [n, [...jumpOdds(n)]] as const));
  let hopes: Map<number, number> = new Map(
    FLOORS.map((n) => [n, n === goal ? 0 : PICKS]),
  );
  for (let pass = 0; pass < PASSES; pass += 1) {
    const was = hopes;
    hopes = new Map(
      FLOORS.map((n) => [
        n,
        n === goal
          ? 0
          : 1 + leastOf(odds.get(n) ?? [], was, was.get(n) ?? PICKS),
      ]),
    );
  }
  return hopes;
}

const known = new Map<number, Hopes>();

/**
 * How many jumps a being on floor `n` has ahead of it to floor `goal`, both
 * with portals, on average, when it picks well at every stop. Read off the
 * odds a floor's portals keep, so a floor a multiple of seven from the goal
 * comes out near it because jumps peak there, and by how much is not guessed.
 */
export function jumpsAhead(n: number, goal: number): number {
  const hopes = known.get(goal) ?? hopesFor(goal);
  known.set(goal, hopes);
  return hopes.get(n) ?? Infinity;
}
