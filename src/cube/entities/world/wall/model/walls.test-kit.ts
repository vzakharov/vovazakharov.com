import { isRoom, type Room, roomKey } from '../../room';
import type { Walls } from './walls';

/**
 * Walls closed everywhere but between the listed rooms' neighbours: each pair
 * of consecutive rooms of a path is one opening. Asking past the cube throws,
 * so a test fails if the walk ever reaches beyond it.
 */
export function pathWalls(...paths: Room[][]): Walls {
  const open = new Set<string>();
  for (const path of paths) {
    for (const [i, room] of path.entries()) {
      const next = path[i + 1];
      if (next === undefined) break;
      const west = next.x < room.x || next.y < room.y ? next : room;
      const side = next.x === room.x ? 'S' : 'E';
      open.add(`${side} ${roomKey(west)}`);
    }
  }
  const ask = (side: string) => (n: number, x: bigint, y: bigint) => {
    if (!isRoom(n, x, y)) throw new Error(`Asked past the cube: ${x}, ${y}`);
    return open.has(`${side} ${roomKey({ n, x, y })}`);
  };
  return { isOpenEast: ask('E'), isOpenSouth: ask('S') };
}

/** Numbers from 0 to 1, the same ones every run from the same `seed`. */
export function drawsFrom(seed: number): () => number {
  let last = seed;
  return () => {
    last = (last * 48_271) % 2_147_483_647;
    return last / 2_147_483_647;
  };
}
