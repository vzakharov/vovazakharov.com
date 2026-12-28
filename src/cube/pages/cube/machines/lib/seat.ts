import { lerp, smoothstep } from '@/scene/shared/lib/ease';

import { scaled, unit3 } from '@/gpu/shared/view';

import { FOV_Y } from '@/cube/shared/lib/body';
import {
  blended,
  type Facet,
  type InRoom,
  minus,
  plus,
  type Pose,
  type Room,
  roomKey,
  type Vec3,
} from '@/cube/entities/world';
import type { Cabinet } from '@/cube/features/decor';

import { halfAcrossOf } from '../../lens';

/** How far from a glass's middle, on the level, a body can take its stick: 1.8 m on every floor. */
const TAKEN_WITHIN = 0.36;

/** How far off the gaze, in radians, a glass may be and still be taken: 40°. */
const LOOKED_AT = (40 * Math.PI) / 180;

/**
 * How a glass is seen by who plays at it: how much of the view's height it
 * fills, and how far under its middle they look, in radians, to have the hands
 * on the panel in sight. A table's panel is nearer the eye than its glass.
 */
const CABINET = { height: 0.64, lowered: 0.115 };
const TABLE = { height: 0.5, lowered: 0.28 };

/** The most of the view's width a glass fills. */
const WIDEST = 0.94;

/** How far from straight down an eye over a glass lying flat looks, in radians. */
const OVER = 0.5;

/** The middle of a face. */
export const centreOf = ({ corners: [a, , c] }: Facet): Vec3 =>
  blended(a, c, 0.5);

/** Whether a glass lies flat, to be looked down into. */
export const liesFlat = ({ normal }: Facet): boolean => normal[1] > 0.7;

const turnBetween = (from: number, to: number): number =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** How far off the gaze of `pose` a spot of its room is, in radians. */
const askewTo = ({ u, v, yaw }: Pose, x: number, z: number): number =>
  Math.abs(turnBetween(yaw, Math.atan2(z - v, x - u)));

/** Whether a body at `pose` looks nearer to `cabinet`'s glass than to `spot`. */
export function looksRather(
  pose: Pose,
  { glass }: Cabinet,
  spot: InRoom,
): boolean {
  const [x, , z] = centreOf(glass);
  return askewTo(pose, x, z) < askewTo(pose, spot.u, spot.v);
}

/** Which of `cabinets` a body at `pose` could play at: the nearest in its room, looked at from its front. */
export function takenFrom<At extends { built: Cabinet }>(
  pose: Pose,
  cabinets: readonly At[],
): At | null {
  const [nearest] = cabinets
    .filter(({ built }) => roomKey(built.room) === roomKey(pose))
    .flatMap((at) => {
      const { glass } = at.built;
      const [x, , z] = centreOf(glass);
      const [du, dv] = [x - pose.u, z - pose.v];
      const off = Math.hypot(du, dv);
      const isBefore = glass.normal[0] * du + glass.normal[2] * dv < 0;
      const askew = askewTo(pose, x, z);
      const isFlat = liesFlat(glass);
      return off < TAKEN_WITHIN && askew < LOOKED_AT && (isBefore || isFlat)
        ? [{ at, off }]
        : [];
    })
    .toSorted((a, b) => a.off - b.off);
  return nearest?.at ?? null;
}

/**
 * Where the eye of who plays at `cabinet` is, on a screen `aspect` wide per
 * unit of height: square before the glass and as near as shows all of it, or
 * over one that lies flat, from the side its stick is on.
 */
export function seatAt(
  { glass, panel }: Cabinet,
  { scale }: Pose,
  aspect: number,
): Pose {
  const { n, x, y }: Room = glass.room;
  const [a, b, , d] = glass.corners;
  const middle = centreOf(glass);
  const isFlat = liesFlat(glass);
  const { height, lowered } = isFlat ? TABLE : CABINET;
  const [ox, , oz] = minus(centreOf(panel), middle);
  const back = isFlat
    ? unit3(
        plus(
          scaled(glass.normal, Math.cos(OVER)),
          scaled(unit3([ox, 0, oz]), Math.sin(OVER)),
        ),
      )
    : glass.normal;
  const off = Math.max(
    Math.hypot(...minus(d, a)) / (2 * Math.tan(FOV_Y / 2) * height),
    Math.hypot(...minus(b, a)) / (2 * halfAcrossOf(aspect) * WIDEST),
  );
  const [u, eyeAbove, v] = plus(middle, scaled(back, off));
  return {
    n,
    x,
    y,
    u,
    v,
    eyeAbove,
    scale,
    yaw: Math.atan2(-back[2], -back[0]),
    elevation: -Math.asin(back[1]) - lowered,
  };
}

/** The eye `share` of the way from `from` to `to`, two poses of one room, easing out of one and into the other. */
export function glidedTo(from: Pose, to: Pose, share: number): Pose {
  const t = smoothstep(0, 1, share);
  return {
    ...from,
    u: lerp(from.u, to.u, t),
    v: lerp(from.v, to.v, t),
    eyeAbove: lerp(from.eyeAbove, to.eyeAbove, t),
    yaw: from.yaw + turnBetween(from.yaw, to.yaw) * t,
    elevation: lerp(from.elevation, to.elevation, t),
  };
}
