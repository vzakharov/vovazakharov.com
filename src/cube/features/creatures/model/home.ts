import type { Named } from '@/kernel/shared/typings';

import type { OfRestroom } from '@/cube/entities/ledger';
import {
  DEEPEST_FLOOR,
  restroomIn,
  restroomRolled,
  type RolledMaze,
  type Room,
  roomAt,
} from '@/cube/entities/world';

/** The highest floor a creature may live on: a higher one has hardly a restroom to choose from. */
const HIGHEST = 10;

const FLOORS = Array.from(
  { length: DEEPEST_FLOOR - HIGHEST + 1 },
  (_, down) => HIGHEST + down,
);

/**
 * Whose drawing `hangsAt` a restroom, by its key, wherever nobody has pinned it:
 * what the live site's ledger has of one pinned in another world.
 */
export type Homed = { hangsAt?: string };

/**
 * The restroom a creature's drawing hangs in wherever no player has pinned it:
 * where it `hangsAt`, or with none the one it was pinned in elsewhere, the maze
 * being the same in every world. Where that `isTaken`, or the maze has changed
 * and it is no restroom now, any other, as `restroomRolled` has it under its
 * `name`.
 */
export function homeOf(
  rolled: RolledMaze,
  { name, restroom, hangsAt = restroom }: Homed & Named & OfRestroom,
  isTaken: (restroom: string) => boolean,
): Room {
  const room = roomAt(hangsAt);
  return restroomIn(rolled, room) !== null && !isTaken(hangsAt)
    ? room
    : restroomRolled(rolled, `cube/creatures/${name}/home`, FLOORS, isTaken);
}
