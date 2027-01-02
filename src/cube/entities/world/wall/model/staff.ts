import type { RolledMaze } from '../../maze';
import { type DoorWall, stepped, STEPS } from '../../room';
import { kindIn } from './wall-kinds';

/**
 * The side of `wall` the backroom its door is the way into is on: 1 for its
 * east or south room, -1 for its west or north one, null where the wall has no
 * such door. A door between two of them keeps nobody out.
 */
export function staffBehind(rolled: RolledMaze, wall: DoorWall): 1 | -1 | null {
  const { n, x, y, isEast } = wall;
  const [east, south] = STEPS;
  const near = { n, x, y };
  const [isNear, isFar] = [near, stepped(near, isEast ? east : south)].map(
    (room) => rolled.isBackroom(room),
  );
  if (isNear === isFar || kindIn(rolled, wall) !== 'door') return null;
  return isNear === true ? -1 : 1;
}
