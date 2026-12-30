import type { Named } from '@/kernel/shared/typings';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  DEEPEST_FLOOR,
  restroomSomewhere,
  type RolledMaze,
  type Room,
  roomKey,
} from '@/cube/entities/world';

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

/** Who is at home on `homeFloor`, or, with none, on whichever floor is rolled. */
export type Homed = { homeFloor?: number };

/**
 * The restroom the drawing of the creature called `name` hangs in wherever no
 * player has pinned it: any of the maze, or of its `homeFloor`, the same in
 * every world, and the next one rolled where that `isTaken`, by its key.
 * Finding one walks a floor's rooms by the hundred, so whoever asks keeps the
 * answer.
 */
export function homeOf(
  rolled: RolledMaze,
  { name, homeFloor }: Named & Homed,
  isTaken: (restroom: string) => boolean,
): Room {
  const homes = rollWith(Homes, (path) =>
    pathHash('0')(`cube/creatures/${name}/home/${path}`),
  );
  for (let nth = 0; ; nth += 1) {
    const { floor, ...somewhere } = homes.at({ nth });
    const n = homeFloor ?? HIGHEST + floor;
    const found = restroomSomewhere(rolled, n, somewhere);
    if (found !== null && !isTaken(roomKey(found.room))) return found.room;
  }
}
