import { type Doors, EXIT } from './doorway';
import { type DoorWall, isSameWall } from './wall-frame';
import type { Walls } from './walls';

/** What a shut wall shows a map: a door — a portal among them — or a wall. */
export type Shut = 'door' | 'wall';

/**
 * What `wall` shows a map, from `walls` alone, or null where nothing stands in
 * it: a portal reads as the door `isDoor` takes it for, floor 1's way out as a
 * door, and a wall past the floor's edge as a wall.
 */
export function shutOf(walls: Walls & Doors, wall: DoorWall): Shut | null {
  if (walls.isDoor(wall) || isSameWall(wall, EXIT.wall)) return 'door';
  const { n, x, y, isEast } = wall;
  return (isEast ? walls.isOpenEast : walls.isOpenSouth)(n, x, y)
    ? null
    : 'wall';
}
