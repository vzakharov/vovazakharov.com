import { EYE_HEIGHT } from '@/cube/shared/lib/body';

import type { SignMount } from './mount';
import type { Pose } from './pose';
import type { Room } from './room';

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
