import type { Named } from '@/kernel/shared/typings';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  DEEPEST_FLOOR,
  restroomSomewhere,
  type RolledMaze,
  type Room,
  roomAt,
  roomKey,
} from '@/cube/entities/world';

/** Whatever has a home of its own: `keepsTo` is the one restroom it knows its way about, for as long as it knows only one. */
export type Homed = Named & { keepsTo?: string };


/** The highest floor a creature may live on: a higher one has hardly a restroom to choose from. */
const HIGHEST = 10;

const Homes = roll.over(
  roll.key({ nth: roll.int }),
  roll.struct({
    floor: roll.pick(DEEPEST_FLOOR - HIGHEST + 1),
    across: roll.wide(),
    down: roll.wide(),
  }),
);

/**
 * The restroom the drawing of the creature called `name` hangs in wherever no
 * player has pinned it: any of the maze, the same in every world of it, and the
 * next one rolled where that `isTaken`, by its key. Finding one walks a floor's
 * rooms by the hundred, so whoever asks keeps the answer.
 */
export function homeOf(
  rolled: RolledMaze,
  { name, keepsTo }: Homed,
  isTaken: (restroom: string) => boolean,
): Room {
  if (keepsTo !== undefined && !isTaken(keepsTo)) return roomAt(keepsTo);
  const homes = rollWith(Homes, (path) =>
    pathHash('0')(`cube/creatures/${name}/home/${path}`),
  );
  for (let nth = 0; ; nth += 1) {
    const { floor, ...somewhere } = homes.at({ nth });
    const found = restroomSomewhere(rolled, HIGHEST + floor, somewhere);
    if (found !== null && !isTaken(roomKey(found.room))) return found.room;
  }
}
