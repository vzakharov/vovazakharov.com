import type { RolledMaze } from '../../maze';
import { type DoorWall, stepped, STEPS } from '../../room';
import { kindIn } from './wall-kinds';

/**
 * The side of `wall` the backroom its door is the way into is on, for whoever
 * comes to it from the maze: 1 for its east or south room, -1 for its west or
 * north one, null where the wall has no such door. A door between two of them
 * keeps nobody out, and who comes from the tracks is taken for staff.
 */
export function staffBehind(rolled: RolledMaze, wall: DoorWall): 1 | -1 | null {
  const { n, x, y, isEast } = wall;
  const [east, south] = STEPS;
  const near = { n, x, y };
  const far = stepped(near, isEast ? east : south);
  const isNear = rolled.isBackroom(near);
  if (isNear === rolled.isBackroom(far) || kindIn(rolled, wall) !== 'door')
    return null;
  if (rolled.groundOf(isNear ? far : near) !== 'maze') return null;
  return isNear ? -1 : 1;
}
