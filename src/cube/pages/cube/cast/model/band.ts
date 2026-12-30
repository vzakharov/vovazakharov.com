import { clamp01, lerp } from '@/scene/shared/lib/ease';

import type { InRoom, InRoomOf, Vec3 } from '@/cube/entities/world';
import { type Stay, stayAt } from '@/cube/features/creatures';

import { thresholdOf } from '../../creatures';

/** Seconds before and after a threshold that music is on its way from the middle of one room to that of the next. */
const MOVES_IN = 7;

/** How high up it plays, in room sides. */
const PLAYS_AT = 0.2;

const MIDDLE: InRoom = { u: 0.5, v: 0.5 };

/**
 * Where the music of whoever's `stays` these are plays, `second` seconds into
 * their night: nobody there plays it, so it keeps to the middle of the room
 * they are in, and goes on to the next with them. It asks for no room as it
 * stands, only which one it is, so as to be known in rooms nobody sees.
 */
export function bandAt(
  stays: readonly Stay[],
  second: number,
): InRoomOf & { at: Vec3 } {
  const { room, enters, leaves, from, to } = stayAt(stays, second);
  const isLeaving = second > (from + to) / 2;
  const passing = isLeaving ? leaves : enters;
  const past = isLeaving ? to - second : second - from;
  const door = passing === null ? MIDDLE : thresholdOf(passing, !isLeaving).on;
  const share = clamp01(past / Math.min(MOVES_IN, (to - from) / 2));
  return {
    room,
    at: [
      lerp(door.u, MIDDLE.u, share),
      PLAYS_AT,
      lerp(door.v, MIDDLE.v, share),
    ],
  };
}
