import { EYE_HEIGHT } from '@/cube/shared/lib/body';

import { type Doored, doorSides } from './doorway';
import type { SignMount } from './mount';
import type { Pose } from './pose';
import {
  type InRoomOf,
  type Room,
  roomKey,
  type Sided,
  type Step,
  stepped,
  STEPS,
} from './room';
import { opens } from './rooms';
import type { Suite } from './suite';

/**
 * A whole body arriving on floor `n` by no hole: in the middle of its
 * north-west room, looking east.
 */
export const arrivedOn = (n: number): Pose => ({
  n,
  x: 0n,
  y: 0n,
  u: 0.5,
  v: 0.5,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
  elevation: 0,
});

/**
 * A whole body arriving in a `room` of its own by no hole: in the middle of
 * it, before the `board` that says it is theirs.
 */
export function arrivedHome(room: Room, board: SignMount): Pose {
  const pose = { ...arrivedOn(room.n), ...room };
  const { at } = board;
  return { ...pose, yaw: Math.atan2(at.v - pose.v, at.u - pose.u) };
}

/** How many rooms lie open in a row from `room` by `step`. */
function openAhead(walls: Doored, room: Room, step: Step): number {
  let rooms = 0;
  for (let on = room; opens(walls, on, step); on = stepped(on, step))
    rooms += 1;
  return rooms;
}

/** The room of a suite one goes out of it by, and the side of that room. */
export type WayOut = InRoomOf & Sided;

/**
 * The way out of `suite` that sees the most rooms on, or, with every side of
 * it shut, that has a door.
 */
export function wayOut(walls: Doored, suite: Suite): WayOut {
  const own = new Set(suite.map((room) => roomKey(room)));
  let best: WayOut = { room: suite[0], step: STEPS[0] };
  let most = -1;
  for (const room of suite) {
    const doors = doorSides(walls, room);
    for (const [side, step] of STEPS.entries()) {
      if (own.has(roomKey(stepped(room, step)))) continue;
      const seen =
        openAhead(walls, room, step) + (doors[side] === true ? 0.5 : 0);
      if (seen <= most) continue;
      most = seen;
      best = { room, step };
    }
  }
  return best;
}

/** A whole body in the middle of the room `suite` is left by, looking the `wayOut` of it. */
export function lookingOut(walls: Doored, suite: Suite): Pose {
  const { room, step } = wayOut(walls, suite);
  const [east, south] = step;
  return { ...arrivedOn(room.n), ...room, yaw: Math.atan2(south, east) };
}
