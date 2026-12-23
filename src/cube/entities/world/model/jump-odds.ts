import {
  climbBand,
  headCount,
  jumpWeight,
  portalCount,
  PORTALS,
} from './portal-counts';

const FLOORS = Array.from(
  { length: PORTALS.last - PORTALS.first + 1 },
  (_, at) => PORTALS.first + at,
);

/** The odds that a family headed on floor `h` leads to each floor, by floor. */
function ledTo(h: number): Map<number, number> {
  const below = FLOORS.filter((m) => m > h && climbBand(m, m - h) > 0n);
  const weights = below.map((m) => Number(jumpWeight(m - h)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return new Map([
    [h, 0.5],
    ...below.map((m, at) => [m, (weights[at] ?? 0) / total / 2] as const),
  ]);
}

/**
 * The odds that a portal of floor `n`, any of them at any minute, leads to
 * each floor it can: read off how the floors' families are dealt out, so
 * nothing is sampled. What is missing from 1 is the odds that it is shut or,
 * for a head, leads to its own floor.
 */
export function jumpOdds(n: number): ReadonlyMap<number, number> {
  const portals = Number(portalCount(n));
  const odds = new Map<number, number>();
  if (portals === 0) return odds;
  for (const h of FLOORS.filter((floor) => floor <= n)) {
    const family = h === n ? headCount(n) : climbBand(n, n - h);
    const share = Number(family) / portals;
    if (share === 0) continue;
    for (const [m, chance] of ledTo(h)) {
      if (m === n) continue;
      odds.set(m, (odds.get(m) ?? 0) + share * chance);
    }
  }
  return odds;
}
