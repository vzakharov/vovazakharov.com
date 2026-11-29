import { type Doors, EXIT, wallsAround } from './doorway';
import type { Room } from './room';
import { opens, STEPS } from './rooms';
import { isSameWall } from './wall-frame';
import type { Walls } from './walls';

/** What a wall shows a map: a door — a portal among them — a way through, or a wall. */
export type SideKind = 'door' | 'open' | 'wall';

/** A room as a map draws it: its four sides in the order of `STEPS`, east first. */
export type Charted = {
  room: Room;
  sides: readonly [SideKind, SideKind, SideKind, SideKind];
};

/**
 * `room` as its map shows it, from `walls` alone: a portal reads as the door
 * `isDoor` takes it for, and a hole, being no wall, never shows.
 */
export function chartOf(walls: Walls & Doors, room: Room): Charted {
  const around = wallsAround(room);
  const side = (i: 0 | 1 | 2 | 3): SideKind => {
    const wall = around[i];
    if (walls.isDoor(wall) || isSameWall(wall, EXIT.wall)) return 'door';
    return opens(walls, room, STEPS[i]) ? 'open' : 'wall';
  };
  return { room, sides: [side(0), side(1), side(2), side(3)] };
}
