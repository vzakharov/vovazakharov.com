import type { WithSold } from '@/cube/shared/backend-protocol';
import {
  boughtFirst,
  maze,
  mazeDoored,
  planted,
  type Room,
  turnsIn,
} from '@/cube/entities/world';

/** The planted cube's walls and doors, as if no room were bought: whose floor a corner is, a map asks `floorPlanAmong`. */
export const floorPlan = mazeDoored(maze(planted));

/** `floorPlan` with each corner open to two rooms the floor of whichever was bought first. */
export const floorPlanAmong = (lots: WithSold) => ({
  ...floorPlan,
  slants: boughtFirst(floorPlan.slants, turnsIn(lots)),
});

/** Whether the maze's walls about a room are laid, a frame being too short to lay them in. It has them laid if not. */
export type Laying = { isLaid: (room: Room) => boolean };
