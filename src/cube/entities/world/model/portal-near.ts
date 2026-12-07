import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import type { Vec3 } from '@/cube/shared/lib/vec';

import type { RolledMaze } from './maze';
import { portalAt } from './portals';
import type { Room } from './room';
import { type DoorWall, wallFrame } from './wall-frame';

/** The middle of `wall`'s doorway, halfway up it, in `room`'s frame. */
export function doorwayMiddle(room: Room, wall: DoorWall): Vec3 {
  const [east, up, south] = wallFrame(wall).at(
    DOORWAY_CUT.middle,
    0,
    DOORWAY_CUT.height / 2,
  );
  return [
    east + Number(wall.x - room.x),
    up,
    south + Number(wall.y - room.y),
  ];
}

/**
 * The portal door nearest `room`'s middle among every wall of the rooms
 * within `reach` of it each way — a square `2 · reach + 1` rooms a side —
 * or null where none of them holds one. A tie goes to the wall met first,
 * west to east, then north to south, east walls before south.
 */
export function portalNear(
  rolled: RolledMaze,
  room: Room,
  reach: number,
): DoorWall | null {
  const { n } = room;
  const span = BigInt(reach);
  let nearest: DoorWall | null = null;
  let best = Infinity;
  for (let x = room.x - span - 1n; x <= room.x + span; x += 1n) {
    for (let y = room.y - span - 1n; y <= room.y + span; y += 1n) {
      for (const isEast of [true, false]) {
        // A wall bounding the square from outside belongs to a room past it.
        const outside = isEast ? y < room.y - span : x < room.x - span;
        const wall = { n, x, y, isEast };
        if (outside || portalAt(rolled, wall) === null) continue;
        const [east, , south] = doorwayMiddle(room, wall);
        const far = Math.hypot(east - 0.5, south - 0.5);
        if (far < best) {
          best = far;
          nearest = wall;
        }
      }
    }
  }
  return nearest;
}
