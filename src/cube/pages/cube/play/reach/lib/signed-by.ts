import {
  type Pose,
  type Sign,
  type Signed,
  standsOn,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import type { WithSigns } from '../../../room';

/**
 * The room whose floor a body at `pose` is on, and its sign: past a slanted
 * wall that is not its square's own room.
 */
export function signedBy(pose: Pose, { signOf }: WithSigns): Signed | null {
  const { n, x, y } = standsOn(plantedWalls.slants, pose);
  const room = { n, x, y };
  const sign = signOf(room);
  return sign && { room, sign };
}

/** `signedBy`'s sign, hung where it is in the frame of the square `pose` is in. */
export function signFrom(pose: Pose, signs: WithSigns): Sign | null {
  const signed = signedBy(pose, signs);
  if (signed === null) return null;
  const { room, sign } = signed;
  const [east, south] = [Number(room.x - pose.x), Number(room.y - pose.y)];
  return { ...sign, at: { u: sign.at.u + east, v: sign.at.v + south } };
}
