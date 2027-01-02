import {
  cross3 as cross,
  scaled as times,
  unit3 as unit,
  type Vec3,
} from '@/gpu/shared/view';

import { minus, plus, squared } from '../../room';
import type { WhichHand } from './grip';
import { type Axes, inAxes, padOf } from './hand';
import {
  HAND_LOOSE,
  HAND_PINCH,
  type HandPose,
  heldBetween,
} from './hand-shape';

/** A hand `shut` of the way closed on what its thumb and forefinger hold. */
export const pinched = (shut: number): HandPose =>
  heldBetween(HAND_LOOSE, HAND_PINCH, shut);

/** Where the thumb's and the forefinger's pads are, in a hand's axes, in cm, `shut` of the way closed. */
function padsAt(shut: number): { thumb: Vec3; forefinger: Vec3 } {
  const pose = pinched(shut);
  return { thumb: padOf(pose, 4), forefinger: padOf(pose, 0) };
}

const SHUT = padsAt(1);

/** Where the pads close, in the hand's axes, in cm. */
export const PINCH_AT = times(plus(SHUT.forefinger, SHUT.thumb), 0.5);
/** The way a pinched thing's length runs: square to the pinch, in the palm's plane. */
export const PINCH_AXIS = unit(
  cross(minus(SHUT.thumb, SHUT.forefinger), [0, 0, 1]),
);

/**
 * How far shut a hand is whose thumb and forefinger are `apart` centimetres
 * from each other, found by halving.
 */
export function shutAround(apart: number): number {
  let [open, shut] = [0, 1];
  for (let halving = 0; halving < 20; halving += 1) {
    const middle = (open + shut) / 2;
    const { thumb, forefinger } = padsAt(middle);
    if (Math.hypot(...minus(thumb, forefinger)) > apart) open = middle;
    else shut = middle;
  }
  return shut;
}

/** The way from the forefinger's pad to the thumb's in a hand of `axes`, unit. */
export const acrossPinch = (axes: Axes): Vec3 =>
  unit(inAxes(axes, minus(SHUT.thumb, SHUT.forefinger)));

/**
 * The way the palm of a `side` hand whose fingers run `along` faces for its
 * thumb to be on the `thumbward` face of what it pinches, as nearly as `along`
 * lets it.
 */
export function palmFor(along: Vec3, thumbward: Vec3, side: WhichHand): Vec3 {
  const [, across, through] = minus(SHUT.thumb, SHUT.forefinger);
  const to = squared(thumbward, along);
  const aside = times(cross(along, to), side === 'right' ? -across : across);
  return unit(plus(times(to, through), aside));
}
