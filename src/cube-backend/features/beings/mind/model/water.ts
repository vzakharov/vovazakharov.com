import {
  type InRoom,
  type InRoomOf,
  type Room,
  roomKey,
  settingOf,
} from '@/cube/entities/world';

import { DOUSING, outward, PACE, type Senses } from '../../course';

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
  let shared: Water | null = null;
  let [steps, met] = [0, 0];
  for (const ring of outward(senses, from)) {
    met += ring.length;
    if (met >= ROOMS_MOST) break;
    const arrives = now / 1000 + ((steps + 0.5) * STRAYS) / PACE.lit;
    for (const { room } of ring) {
      const setting = settingOf(senses.walls, senses.looks, room, null);
      const running = senses.showerIn(setting, from.n, arrives);
      if (running !== null && running.until > arrives + DOUSING) {
        const [u, , v] = running.foot;
        if (!isTaken(roomKey(room))) return { room, u, v };
        shared ??= { room, u, v };
      }
    }
    steps += 1;
  }
  return shared;
}
