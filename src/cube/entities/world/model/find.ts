import { type Matchbox, MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';

import type { Lying } from './pose';
import { matchesPriceOf } from './price';
import { roomKey } from './room';

/**
 * What lies there for the taking: a `matchbox` with `matches` in it, or as many
 * loose ones. One that `isWelcome` is a gift to each player, there for them
 * until they have it, whoever else does.
 */
export type Left = {
  as: 'matchbox' | 'matches';
  matches: number;
  isWelcome?: true;
};

/** What was `Left` for the taking, where it lies. */
export type Find = Lying & Left;

/** What taking `count` matches of a find costs, in whole cubles. */
export const chargeFor = ({ room, isWelcome }: Find, count: number): number =>
  isWelcome === true ? 0 : matchesPriceOf(room.n, count);

/** A player's matchboxes once a find is in them, and the matches they `gained`. */
type Pocketed = { matchboxes: Matchbox[]; gained: number };

/**
 * What taking `find` makes of a player's `matchboxes`, or why they cannot. A
 * matchbox joins them; loose matches go into the box `inHand` where it has
 * room, or else into the first that has, as many of them as fit.
 */
export function pocketed(
  matchboxes: readonly Matchbox[],
  { room: at, as, matches }: Find,
  inHand?: string,
): Pocketed | 'no-box' | 'full' {
  if (as === 'matchbox') {
    const found = { room: roomKey(at), matches };
    return { matchboxes: [...matchboxes, found], gained: matches };
  }
  if (matchboxes.length === 0) return 'no-box';
  const roomy = matchboxes.filter((box) => box.matches < MATCHBOX_HOLDS);
  const into = roomy.find(({ room }) => room === inHand) ?? roomy[0];
  if (into === undefined) return 'full';
  const gained = Math.min(matches, MATCHBOX_HOLDS - into.matches);
  return {
    matchboxes: matchboxes.map((box) =>
      box === into ? { ...box, matches: box.matches + gained } : box,
    ),
    gained,
  };
}
