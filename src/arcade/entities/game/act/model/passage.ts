import type { Ticked } from '@/kernel/shared/typings';

import type { Point as Spot } from '@/scene/shared/lib/plane';

import { TICKS } from '../../design';
import type { Place, Played } from './run';

/** Where on a board a door in it is. */
export type WithDoor = { door: Spot };

/** A player's way through a door, for as long as it has taken them, with both boards standing still. */
export type Passage<Act> = Ticked &
  WithDoor & {
    way: 'in' | 'out';
    /** The game the door is in, on the way in as it was before it was touched. */
    outside: Played<Act>;
    /** The game behind it. */
    inside: Played<Act>;
  };

/** How many ticks a way through a door takes. */
export const PASSING = 1.2 * TICKS;

/** The way from `last` to `now`; null where no door is between the two. */
export function passageFrom<Act>(
  last: Place<Act>,
  now: Place<Act>,
): Passage<Act> | null {
  const [way, outside, inside] =
    now.out === last
      ? (['in', last, now] as const)
      : (['out', now, last] as const);
  const { act, before, door } = outside;
  if (inside.out !== outside || door === null) return null;
  const board = (way === 'in' ? before : null) ?? outside.board;
  return { way, outside: { act, board }, inside, door, ticks: 0 };
}
