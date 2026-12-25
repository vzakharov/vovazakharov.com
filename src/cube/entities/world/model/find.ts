import { type Matchbox, MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';

import type { Lying } from './pose';
import { matchboxPriceOf, matchesPriceOf } from './price';
import { type InRoomOf, roomKey } from './room';

/**
 * What may be a gift: one that `isWelcome` is free to each player, and there
 * for them until they have it, whoever else does.
 */
export type Gifted = { isWelcome?: true };

/**
 * What lies there for the taking: a `matchbox` with `matches` in it, or as many
 * loose ones.
 */
export type Left = Gifted & {
  as: 'matchbox' | 'matches';
  matches: number;
};

/** What was `Left` for the taking, where it lies. */
export type Find = Lying & Left;

/** What taking `count` matches of a find costs, with the matchbox they come in, in whole cubles. */
export function chargeFor(
  { room, as, isWelcome }: InRoomOf & Left,
  count: number,
): number {
  if (isWelcome === true) return 0;
  const priceOf = as === 'matchbox' ? matchboxPriceOf : matchesPriceOf;
  return priceOf(room.n, count);
}

/** A player's matchboxes once a find is in them, and the matches they `gained`. */
type Pocketed = { matchboxes: Matchbox[]; gained: number };

/**
 * What taking `find` makes of a player's `matchboxes`, or why they cannot. A
 * matchbox joins them. Loose matches go into the first with room among those
 * with matches, and, once all of these are full, into the first empty one,
 * which then comes after them: as many as fit.
 */
export function pocketed(
  matchboxes: readonly Matchbox[],
  { room: at, as, matches }: Find,
): Pocketed | 'no-box' | 'full' {
  if (as === 'matchbox') {
    const found = { room: roomKey(at), matches };
    return { matchboxes: [...matchboxes, found], gained: matches };
  }
  if (matchboxes.length === 0) return 'no-box';
  const filled = matchboxes.filter((box) => box.matches > 0);
  const [firstEmpty, ...empty] = matchboxes.filter((box) => box.matches === 0);
  const into = filled.find((box) => box.matches < MATCHBOX_HOLDS) ?? firstEmpty;
  if (into === undefined) return 'full';
  const gained = Math.min(matches, MATCHBOX_HOLDS - into.matches);
  const topped = { ...into, matches: into.matches + gained };
  return {
    matchboxes:
      into === firstEmpty
        ? [...filled, topped, ...empty]
        : matchboxes.map((box) => (box === into ? topped : box)),
    gained,
  };
}
