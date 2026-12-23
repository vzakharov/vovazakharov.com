import {
  type Facing,
  isPortal,
  isRoom,
  type Room,
  roomBeyond,
  roomKey,
  settingOf,
  wallsAround,
} from '@/cube/entities/world';

import { DOUSING, PACE } from './pace';
import type { Senses } from './senses';

/** The rooms looked into for running water at most: one in forty has some. */
const ROOMS_MOST = 260;

/** How much longer the walk may be than the search has it, which goes the shortest way. */
const STRAYS = 1.35;

const opensOnto = ({ walls, rolled }: Senses, wall: Facing): boolean => {
  const { n, x, y, isEast } = wall;
  if (isEast ? walls.isOpenEast(n, x, y) : walls.isOpenSouth(n, x, y)) {
    return true;
  }
  return walls.isDoor(wall) && !isPortal(wall, rolled);
};

/** The water a being makes for: the room it runs in, and where in it. */
export type Water = { room: Room; u: number; v: number };

/**
 * The nearest shower on foot from `from`, a room of the floor that has them,
 * that will be running when a being setting out at `now` gets there, and
 * until it is out. The schedule is known ahead, so one not running yet is as
 * good as one that is; null where none is near.
 */
export function waterNear(
  senses: Senses,
  from: Room,
  now: number,
): Water | null {
  const { n } = from;
  const seen = new Set([roomKey(from)]);
  let ring: Room[] = [from];
  for (let steps = 0; ring.length > 0 && seen.size < ROOMS_MOST; steps += 1) {
    const arrives = now / 1000 + ((steps + 0.5) * STRAYS) / PACE.lit;
    for (const room of ring) {
      const setting = settingOf(senses.walls, senses.looks, room, null);
      const running = senses.showerIn(setting, n, arrives);
      if (running !== null && running.until > arrives + DOUSING) {
        const [u, , v] = running.foot;
        return { room, u, v };
      }
    }
    const next: Room[] = [];
    for (const room of ring) {
      for (const wall of wallsAround(room)) {
        const beyond = roomBeyond(wall);
        const key = roomKey(beyond);
        if (seen.has(key) || !isRoom(n, beyond.x, beyond.y)) continue;
        if (!opensOnto(senses, wall)) continue;
        seen.add(key);
        next.push(beyond);
      }
    }
    ring = next;
  }
  return null;
}
