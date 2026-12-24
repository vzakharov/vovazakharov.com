import {
  type InRoom,
  type InRoomOf,
  type Room,
  roomBeyond,
  roomKey,
  settingOf,
} from '@/cube/entities/world';

import { DOUSING, PACE, type Senses, stepsFrom } from '../../course';

/** The rooms looked into for running water at most: one in forty has some. */
const ROOMS_MOST = 260;

/** How much longer the walk may be than the search has it, which goes the shortest way. */
const STRAYS = 1.35;

/** The water a being makes for: the room it runs in, and where in it. */
export type Water = InRoomOf & InRoom;

/**
 * The nearest shower on foot from `from`, a room of the floor that has them,
 * that will be running when a being setting out at `now` gets there, and
 * until it is out. The schedule is known ahead, so one not running yet is as
 * good as one that is. One that `isTaken` is made for only where there is no
 * other; null where none is near.
 */
export function waterNear(
  senses: Senses,
  from: Room,
  now: number,
  isTaken: (room: string) => boolean,
): Water | null {
  const { n } = from;
  let shared: Water | null = null;
  const seen = new Set([roomKey(from)]);
  let ring: Room[] = [from];
  for (let steps = 0; ring.length > 0 && seen.size < ROOMS_MOST; steps += 1) {
    const arrives = now / 1000 + ((steps + 0.5) * STRAYS) / PACE.lit;
    for (const room of ring) {
      const setting = settingOf(senses.walls, senses.looks, room, null);
      const running = senses.showerIn(setting, n, arrives);
      if (running !== null && running.until > arrives + DOUSING) {
        const [u, , v] = running.foot;
        if (!isTaken(roomKey(room))) return { room, u, v };
        shared ??= { room, u, v };
      }
    }
    const next: Room[] = [];
    for (const room of ring) {
      for (const out of stepsFrom(senses, room)) {
        const beyond = roomBeyond(out);
        const key = roomKey(beyond);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(beyond);
      }
    }
    ring = next;
  }
  return shared;
}
