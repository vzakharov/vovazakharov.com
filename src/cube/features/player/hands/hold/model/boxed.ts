import {
  blended,
  dot,
  MATCHBOX,
  plus,
  squared,
  type ThingAt,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import type { View } from '../../../body';
import { type Axes, CM, inAxes } from '../../../hand';
import { acrossPinch, shutAround } from './pinch';

/** How far shut a hand is on the box, its lid and floor between the pads. */
export const ON_BOX = shutAround(MATCHBOX.tall / CM);

/** How far up its stick a match is pinched, in room sides. */
export const MATCH_GRIP = 0.0032;

/** How far out of the pinch the box's middle is, along the fingers, in cm. */
export const BOX_OUT = 3.6;

/**
 * How the box stands in a hand of `axes`, pinched at `at` by its lid and
 * floor, by a body at `scale`: on along the fingers, its label to the eye of
 * `view`.
 */
export function inHand(
  at: Vec3,
  axes: Axes,
  scale: number,
  view: View,
): ThingAt {
  const across = acrossPinch(axes);
  const up = times(across, dot(across, view.ahead) > 0 ? -1 : 1);
  const along = squared(axes[0], up);
  return {
    centred: plus(at, times(along, BOX_OUT * scale * CM)),
    lengthwise: along,
    faceward: up,
  };
}

/** A box `share` of the way from lying as `a` to being held as `b`. */
export function boxBetween(a: ThingAt, b: ThingAt, share: number): ThingAt {
  const up = unit(blended(a.faceward, b.faceward, share));
  // The nearer end leads, so the box never turns end over end.
  const lead = times(
    a.lengthwise,
    dot(a.lengthwise, b.lengthwise) < 0 ? -1 : 1,
  );
  return {
    centred: blended(a.centred, b.centred, share),
    lengthwise: squared(blended(lead, b.lengthwise, share), up),
    faceward: up,
  };
}

/** Places given as the eye has them, in the room's frame. */
export const fromEye =
  ({ eye, ahead, right, up }: View, scale: number) =>
  (at: Vec3): Vec3 =>
    plus(eye, times(inAxes([ahead, right, up], at), scale));
