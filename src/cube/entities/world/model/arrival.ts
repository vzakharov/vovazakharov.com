import { EYE_HEIGHT } from '@/cube/shared/lib/body';

import { type Doored, doorSides } from './doorway';
import type { SignMount } from './mount';
import type { Pose } from './pose';
import type { Room } from './room';
import { opens, type Step, stepped, STEPS } from './rooms';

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

/**
 * A whole body in the middle of `room`, looking out of it: the way it sees the
 * most rooms on, or, with every side of it shut, at a door.
 */
export function lookingOut(walls: Doored, room: Room): Pose {
  const doors = doorSides(walls, room);
  const seen = STEPS.map(
    (step, side) =>
      openAhead(walls, room, step) + (doors[side] === true ? 0.5 : 0),
  );
  const [east, south] = STEPS[seen.indexOf(Math.max(...seen))] ?? STEPS[0];
  return { ...arrivedOn(room.n), ...room, yaw: Math.atan2(south, east) };
}
