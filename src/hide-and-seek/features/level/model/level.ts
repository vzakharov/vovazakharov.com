/** A stretch of one floor laid out flat, and what an eye on it sees. */
import type { Point } from '@/scene/shared/lib/plane';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { HALF_LOOK } from '@/cube/shared/lib/body';
import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type DoorWall,
  type Heading,
  isPortal,
  isRoom,
  isSameWall,
  maze,
  mazeDoored,
  planted,
  type Room,
  shutOf,
} from '@/cube/entities/world';

/** The walls and the doors of every floor. */
export const walls = mazeDoored(maze(planted.seed));

/** What stands between two rooms side by side. A portal leads elsewhere, so no eye is followed through one. */
type Between = 'open' | 'door' | 'portal' | 'wall';

/**
 * The floor around one room of it, laid out flat: a point is so many room
 * sides east and south of that room's north-west corner, and a room is told by
 * the point of its own.
 */
export type Level = {
  /** What is east of the room at `x`, `y`, or south of it. */
  between: (x: number, y: number, isEast: boolean) => Between;
  /** The wall east or south of the room at `x`, `y`. */
  wallAt: (x: number, y: number, isEast: boolean) => DoorWall;
  isIn: (x: number, y: number) => boolean;
  /** Whether `room` can be laid out on it: one of its floor, and not too far. */
  holds: (room: Room) => boolean;
  /** Where `u`, `v` of `room` is. */
  spotOf: (room: Room, u: number, v: number) => Point;
};

/** How far a level is ever asked about, either way. */
const FAR = 1 << 15;

export function levelAbout(first: Room): Level {
  const kept = new Map<number, Between>();
  const { n, x: east, y: south } = first;
  const wallAt = (x: number, y: number, isEast: boolean): DoorWall => ({
    n,
    x: east + BigInt(x),
    y: south + BigInt(y),
    isEast,
  });
  const read = (wall: DoorWall): Between => {
    const shut = shutOf(walls, wall);
    if (shut === null) return 'open';
    return shut === 'door' && isPortal(wall) ? 'portal' : shut;
  };
  return {
    wallAt,
    between: (x, y, isEast) => {
      const key = ((x + FAR) * 2 * FAR + y + FAR) * 2 + (isEast ? 1 : 0);
      const is = kept.get(key) ?? read(wallAt(x, y, isEast));
      kept.set(key, is);
      return is;
    },
    isIn: (x, y) => {
      const room = wallAt(x, y, true);
      return isRoom(n, room.x, room.y);
    },
    holds: (room) => {
      const [x, y] = [Number(room.x - east), Number(room.y - south)];
      return room.n === n && Math.max(Math.abs(x), Math.abs(y)) < FAR / 2;
    },
    spotOf: (room, u, v) => ({
      x: Number(room.x - east) + u,
      y: Number(room.y - south) + v,
    }),
  };
}

/** Room sides an eye sees along a floor. */
export const SEEN_WITHIN = 24;

/** Whether `door` is one of those `ajar`. */
export const standsOpen = (ajar: readonly DoorWall[], door: DoorWall) =>
  ajar.some((other) => isSameWall(other, door));

/** How far an eye at `from` sees along `angle`, in room sides, past the doors `ajar`. */
export function sightAlong(
  level: Level,
  from: Point,
  angle: number,
  ajar: readonly DoorWall[],
): number {
  const [east, south] = [Math.cos(angle), Math.sin(angle)];
  let [x, y] = [Math.floor(from.x), Math.floor(from.y)];
  let far = 0;
  while (far < SEEN_WITHIN) {
    const toEast =
      east === 0 ? Infinity : (x + (east > 0 ? 1 : 0) - from.x) / east;
    const toSouth =
      south === 0 ? Infinity : (y + (south > 0 ? 1 : 0) - from.y) / south;
    const isEast = toEast < toSouth;
    far = Math.min(toEast, toSouth);
    const [atX, atY] = [
      isEast && east < 0 ? x - 1 : x,
      !isEast && south < 0 ? y - 1 : y,
    ];
    const is = level.between(atX, atY, isEast);
    const along = isEast ? from.y + south * far - y : from.x + east * far - x;
    const isThrough =
      is === 'open' ||
      (is === 'door' &&
        standsOpen(ajar, level.wallAt(atX, atY, isEast)) &&
        along > DOORWAY_CUT.from &&
        along < DOORWAY_CUT.to);
    if (!isThrough) return far;
    if (isEast) x += Math.sign(east);
    else y += Math.sign(south);
  }
  return SEEN_WITHIN;
}

/** Half a body's width, by which it shows round a corner. */
const HALF = 0.05;

/** Whether an eye at `from`, turned to `yaw`, sees any of a body at `to`. */
export function isInView(
  level: Level,
  from: Point & Heading,
  to: Point,
  ajar: readonly DoorWall[],
): boolean {
  const [east, south] = [to.x - from.x, to.y - from.y];
  const far = Math.hypot(east, south);
  if (far < HALF) return true;
  const aside = shortTurn(Math.atan2(south, east) - from.yaw);
  if (Math.abs(aside) > HALF_LOOK) return false;
  return [-HALF, 0, HALF].some((off) => {
    const angle = Math.atan2(
      south + (off * east) / far,
      east - (off * south) / far,
    );
    return sightAlong(level, from, angle, ajar) >= far;
  });
}
