import { memo } from '@/dice/shared/lib/memo';

import type { RolledMaze } from '../../maze';
import { isRoom, type Room, roomKey, type Step } from '../../room';
import type { Slanted } from './corner';
import { isPassableEast, isPassableSouth } from './wall-kinds';

/** A floor some of whose rooms are the metro's: its tunnels, its stations and what opens onto them. */
export type WithMetro = { isMetro: (room: Room) => boolean };

/**
 * A floor's walls, asked one wall at a time. A wall touching a room outside
 * floor `n` — the floor's outer boundary, or anything past it — is closed, so
 * callers ask about any neighbour without bounds checks. A floor whose walls
 * are all straight may leave its `slants` out, and one with no metro on it its
 * `isMetro`.
 */
export type Walls = {
  /** The wall between `(x, y)` and `(x + 1, y)`. */
  isOpenEast: (n: number, x: bigint, y: bigint) => boolean;
  /** The wall between `(x, y)` and `(x, y + 1)`. */
  isOpenSouth: (n: number, x: bigint, y: bigint) => boolean;
} & Partial<Slanted & WithMetro>;

type Predicate = typeof isPassableEast;
type Wall = Walls['isOpenEast'];

function cached(rolled: RolledMaze, predicate: Predicate): Wall {
  const kept = memo<boolean>();
  return (n, x, y) =>
    kept(roomKey({ n, x, y }), () => predicate(rolled, n, x, y));
}

/** `rolled`'s walls, each hashed once while it stays in the cache. */
export function mazeWalls(rolled: RolledMaze): Walls {
  const east = cached(rolled, isPassableEast);
  const south = cached(rolled, isPassableSouth);
  return {
    isOpenEast: (n, x, y) =>
      isRoom(n, x, y) && isRoom(n, x + 1n, y) && east(n, x, y),
    isOpenSouth: (n, x, y) =>
      isRoom(n, x, y) && isRoom(n, x, y + 1n) && south(n, x, y),
  };
}

/** Whether the wall from `room` towards `[dx, dy]` is open. */
export function opens(
  walls: Walls,
  { n, x, y }: Room,
  [dx, dy]: Step,
): boolean {
  if (dx === 1) return walls.isOpenEast(n, x, y);
  if (dx === -1) return walls.isOpenEast(n, x - 1n, y);
  if (dy === 1) return walls.isOpenSouth(n, x, y);
  return walls.isOpenSouth(n, x, y - 1n);
}
