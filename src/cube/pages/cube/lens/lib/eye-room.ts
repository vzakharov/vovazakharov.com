import {
  descend,
  groundAt,
  parent,
  type Pose,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { FAR } from './camera';

/** An eye in the middle of `room`, looking level and east: a frame to build a mesh in. */
export const poseIn = (room: Room): Pose => ({
  ...room,
  u: 0.5,
  v: 0.5,
  yaw: 0,
  elevation: 0,
  scale: 1,
  eyeAbove: 0,
});

/**
 * The room an outside eye's frame is built in: floor 1's, whose sides are the
 * cube frame's units.
 */
export const FIRST_ROOM: Pose = poseIn({ n: 1, x: 0n, y: 0n });

/**
 * `pose` on the floor whose room holds its eye: the floor below once a
 * falling eye has passed under its slab, so the mesh is that room's. A small
 * one on a track's bed is under the slab's level too, and not through it.
 */
export const inEyeRoom = (pose: Pose): Pose =>
  pose.eyeAbove < groundAt(plantedWalls, pose) ? descend(pose) : pose;

/**
 * Whether a mesh built in the frame of `built` can stand in for `eye`'s own
 * until that is built: on its floor within the mesh's reach, or the room over
 * or under it, as a fall leaves it. A body a portal carried elsewhere is
 * neither, however near the floor.
 */
export function standsIn(built: Room, eye: Room): boolean {
  if (built.n === eye.n) {
    const reach = BigInt(FAR);
    const within = (d: bigint) => d <= reach && d >= -reach;
    return within(eye.x - built.x) && within(eye.y - built.y);
  }
  const [over, under] = built.n < eye.n ? [built, eye] : [eye, built];
  return under.n - over.n === 1 && roomKey(parent(under)) === roomKey(over);
}
