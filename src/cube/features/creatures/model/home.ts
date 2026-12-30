import type { Named } from '@/kernel/shared/typings';

import {
  DEEPEST_FLOOR,
  restroomRolled,
  type RolledMaze,
  type Room,
<<<<<<< HEAD:src/cube/features/happenings/creatures/model/home.ts
  roomAt,
=======
  roomKey,
>>>>>>> origin/claude/creatures-roam-xqpryp:src/cube/features/creatures/model/home.ts
} from '@/cube/entities/world';

/** The highest floor a creature may live on: a higher one has hardly a restroom to choose from. */
const HIGHEST = 10;

const FLOORS = Array.from(
  { length: DEEPEST_FLOOR - HIGHEST + 1 },
  (_, down) => HIGHEST + down,
);

/** Who is at home on `homeFloor`, or, with none, on whichever floor is rolled. */
export type Homed = { homeFloor?: number };

/**
 * The restroom the drawing of the creature called `name` hangs in wherever no
<<<<<<< HEAD:src/cube/features/happenings/creatures/model/home.ts
 * player has pinned it: any of the maze, as `restroomRolled` has it.
=======
 * player has pinned it: any of the maze, or of its `homeFloor`, the same in
 * every world, and the next one rolled where that `isTaken`, by its key.
 * Finding one walks a floor's rooms by the hundred, so whoever asks keeps the
 * answer.
>>>>>>> origin/claude/creatures-roam-xqpryp:src/cube/features/creatures/model/home.ts
 */
export const homeOf = (
  rolled: RolledMaze,
  { name, homeFloor }: Named & Homed,
  isTaken: (restroom: string) => boolean,
<<<<<<< HEAD:src/cube/features/happenings/creatures/model/home.ts
): Room =>
  keepsTo !== undefined && !isTaken(keepsTo)
    ? roomAt(keepsTo)
    : restroomRolled(rolled, `cube/creatures/${name}/home`, FLOORS, isTaken);
=======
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
>>>>>>> origin/claude/creatures-roam-xqpryp:src/cube/features/creatures/model/home.ts
