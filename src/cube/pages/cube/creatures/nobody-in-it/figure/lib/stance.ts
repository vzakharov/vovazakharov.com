import type { Scaling, WithTilt } from '@/scene/shared/lib/plane';

import {
  type Heading,
  minus,
  plus,
  times,
  type Vec3,
} from '@/cube/entities/world';
import { about, heading, turned } from '@/cube/features/happenings';

/** One of the sheet's units in room sides, once it is off the paper: the whole of it comes up to one's thigh. */
export const PER_UNIT = 1 / 3100;

/** Where a point of the figure, so far along the line it is on, is in the room. */
export type Placing = (point: Vec3, along: number) => Vec3;

/** How big it is, 1 being as it walks about, and how far it leans: `nods` forward, and a `tilt` over to its own right, in radians. */
export type Leant = Scaling & WithTilt & { nods: number };

/** How the face is held: `stands` is where the soles of its drawn feet are, whether or not the real ones are there, and it leans about `hinge` units above those. */
export type HeldUp = Heading & Leant & { stands: Vec3; hinge: number };

/** Some of one hair's way of its own: `pushed` so far, in units, `twisted` in radians to its own right, and `folded` shut, 0 to 1. */
export type Hair = { pushed: Vec3; twisted: number; folded: number };

/** What the figure is doing with itself, all but where it is, in the sheet's units and in radians. */
export type Gesture = {
  /** How far round a head the beard and the glasses go: 1 as round one, 0 flat against something. */
  wraps: number;
  /** Where the eyes have rolled to from where they were drawn, to its right and up. */
  look: readonly [right: number, up: number];
  /** How far open its mouth is, 0 to 1. */
  yawns: number;
  /** How far the eye that ran out of its frame has run. */
  drips: number;
  /** How much farther apart the glasses are than they were drawn. */
  splays: number;
  /** How far each half of the glasses hangs down from the bridge. */
  slips: readonly [left: number, right: number];
};

export const FACE_AS_DRAWN: Gesture = {
  wraps: 1,
  look: [0, 0],
  yawns: 0,
  drips: 7,
  splays: 0,
  slips: [0, 0],
};

/** The room's frame for the face as it is `held`. */
export function placedAs(held: HeldUp): (point: Vec3) => Vec3 {
  const { stands, yaw, nods, tilt, hinge, scale } = held;
  const turn = turned(
    about([0, 0, 1], -nods),
    about([1, 0, 0], tilt),
    heading(yaw),
  );
  const big = PER_UNIT * scale;
  const along = (axis: Vec3): Vec3 => times(turn(axis), big);
  // Asked of every corner there is on every frame, so the turning is done once.
  const forth = along([1, 0, 0]);
  const over = along([0, 1, 0]);
  const aside = along([0, 0, 1]);
  const hangs = plus(stands, [0, hinge * big, 0]);
  const from = minus(hangs, times(over, hinge));
  return ([out, up, right]) => [
    from[0] + forth[0] * out + over[0] * up + aside[0] * right,
    from[1] + forth[1] * out + over[1] * up + aside[1] * right,
    from[2] + forth[2] * out + over[2] * up + aside[2] * right,
  ];
}
