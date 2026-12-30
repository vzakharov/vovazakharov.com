import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  type InRoom,
  type Pose,
  type Restroom,
  type Room,
  roomKey,
  type WallMounted,
} from '@/cube/entities/world';
import { EYE_HEIGHT } from '@/cube/features/player';

/**
 * The middle of `restroom`'s doorway in its room's frame and the way in from
 * it, by which of the room's sides, east to north, its door is in.
 */
export function entranceOf({ room, door }: Restroom): WallMounted {
  const middle = DOORWAY_CUT.middle;
  const isNear = roomKey(door) === roomKey(room);
  const across = isNear ? 1 : 0;
  const inward = isNear ? -1 : 1;
  return door.isEast
    ? { at: { u: across, v: middle }, facing: { u: inward, v: 0 } }
    : { at: { u: middle, v: across }, facing: { u: 0, v: inward } };
}

/** The point `out` room sides before `mounted`, and `aside` to the right of one looking at it. */
export const before = (
  { at, facing }: WallMounted,
  out: number,
  aside = 0,
): InRoom => ({
  u: at.u + facing.u * out - facing.v * aside,
  v: at.v + facing.v * out + facing.u * aside,
});

/** An eye `up` room sides over `from` in `room`'s frame, which may be past its walls, looking at the point `to`, `toUp` high. */
export function looking(
  { n, x, y }: Room,
  from: InRoom,
  to: InRoom,
  toUp = EYE_HEIGHT - 0.04,
  up = EYE_HEIGHT,
): Pose {
  const [east, south] = [to.u - from.u, to.v - from.v];
  const [dx, dy] = [Math.floor(from.u), Math.floor(from.v)];
  return {
    n,
    x: x + BigInt(dx),
    y: y + BigInt(dy),
    u: from.u - dx,
    v: from.v - dy,
    eyeAbove: up,
    scale: 1,
    yaw: Math.atan2(south, east),
    elevation: Math.atan2(toUp - up, Math.hypot(east, south)),
  };
}
