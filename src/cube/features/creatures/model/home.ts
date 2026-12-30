import type { Named } from '@/kernel/shared/typings';

import {
  DEEPEST_FLOOR,
  restroomRolled,
  type RolledMaze,
  type Room,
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
 * player has pinned it: any of the maze, or of its `homeFloor`, as
 * `restroomRolled` has it.
 */
export const homeOf = (
  rolled: RolledMaze,
  { name, homeFloor }: Named & Homed,
  isTaken: (restroom: string) => boolean,
): Room =>
  restroomRolled(
    rolled,
    `cube/creatures/${name}/home`,
    homeFloor === undefined ? FLOORS : [homeFloor],
    isTaken,
  );
