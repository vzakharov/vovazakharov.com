import type { Named } from '@/kernel/shared/typings';

import {
  DEEPEST_FLOOR,
  restroomRolled,
  type RolledMaze,
  type Room,
  roomAt,
} from '@/cube/entities/world';

/** Whatever has a home of its own: `keepsTo` is the one restroom it knows its way about, for as long as it knows only one. */
export type Homed = Named & { keepsTo?: string };

/** The highest floor a creature may live on: a higher one has hardly a restroom to choose from. */
const HIGHEST = 10;

const FLOORS = Array.from(
  { length: DEEPEST_FLOOR - HIGHEST + 1 },
  (_, down) => HIGHEST + down,
);

/**
 * The restroom the drawing of the creature called `name` hangs in wherever no
 * player has pinned it: any of the maze, as `restroomRolled` has it.
 */
export const homeOf = (
  rolled: RolledMaze,
  { name, keepsTo }: Homed,
  isTaken: (restroom: string) => boolean,
): Room =>
  keepsTo !== undefined && !isTaken(keepsTo)
    ? roomAt(keepsTo)
    : restroomRolled(rolled, `cube/creatures/${name}/home`, FLOORS, isTaken);
