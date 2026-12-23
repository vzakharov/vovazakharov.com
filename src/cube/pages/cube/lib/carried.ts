import type { Purse } from '@/cube/entities/world';

/** What of a player's purse they carry about: their cubles and their things. */
export type Held = Pick<Purse, 'balance' | 'carries'>;

/** How many matches are in the matchbox of whoever has `held`; null while they have no matchbox. */
export function matchesOf(held: Held | null): number | null {
  if (held === null) return null;
  const { matchbox, match } = held.carries;
  return matchbox === undefined && match === undefined ? null : (match ?? 0);
}
