import { nearestTurn, shortTurn } from '@/cube/shared/lib/turn';
import type { Gazing, InRoom, Pose, Vec3 } from '@/cube/entities/world';

/**
 * How far from the body's middle a hand takes or touches a thing, in room
 * sides: an arm's length, 1 m on floor 1.
 */
export const ARM_REACH = 0.2;

/** How far off the gaze, in radians, a thing may lie and still be taken: 60°. */
const TAKE_GAZE = Math.PI / 3;

/** Where on its room's floor a point of the room is over. */
export const footAt = ([u, , v]: Vec3): InRoom => ({ u, v });

/** The yaw from `pose` to `at`, in its room, and how far off it is across the floor. */
export function bearing(pose: Pose, at: InRoom) {
  const [du, dv] = [at.u - pose.u, at.v - pose.v];
  return { yaw: Math.atan2(dv, du), away: Math.hypot(du, dv) };
}

/**
 * Whether a body at `pose` can put its hand on `at`, in its room: whole,
 * within reach and looking its way, the elevation aside.
 */
export function canTouch(pose: Pose, at: InRoom): boolean {
  const { yaw, away } = bearing(pose, at);
  return (
    pose.scale >= 1 &&
    away <= ARM_REACH &&
    Math.abs(shortTurn(yaw - pose.yaw)) <= TAKE_GAZE
  );
}

/** The gaze of a body at `pose` turned the short way to look at `at`. */
export function gazeAt(pose: Pose, at: Vec3): Gazing {
  const { yaw, away } = bearing(pose, footAt(at));
  return {
    yaw: nearestTurn(pose.yaw, yaw),
    elevation: Math.atan2(at[1] - pose.eyeAbove, away),
  };
}

/** The gaze `share` of the way from `a` to `b`. */
export const gazeBetween = (a: Gazing, b: Gazing, share: number): Gazing => ({
  yaw: a.yaw + (b.yaw - a.yaw) * share,
  elevation: a.elevation + (b.elevation - a.elevation) * share,
});
