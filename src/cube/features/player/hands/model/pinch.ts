import {
  cross,
  dot,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import {
  type Axes,
  between,
  CM,
  hand,
  inAxes,
  LOOSE,
  padOf,
  PINCH,
} from '../../hand';

/** Where the thumb's and the forefinger's pads are, in a hand's axes, in cm, `shut` of the way closed. */
function padsAt(shut: number): { thumb: Vec3; forefinger: Vec3 } {
  const pose = between(LOOSE, PINCH, shut);
  return { thumb: padOf(pose, 4), forefinger: padOf(pose, 0) };
}

const SHUT = padsAt(1);

/** Where the pads close, in the hand's axes, in cm. */
const PINCH_AT = times(plus(SHUT.forefinger, SHUT.thumb), 0.5);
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

export const partWay = (a: Vec3, b: Vec3, share: number): Vec3 =>
  plus(a, times(minus(b, a), share));

/** `way` turned `angle` about `axis`, a unit vector square to it. */
export const about = (way: Vec3, axis: Vec3, angle: number): Vec3 =>
  plus(times(way, Math.cos(angle)), times(cross(axis, way), Math.sin(angle)));

/**
 * How a hand comes to what it holds at `at`: its arm from `arm`, an elbow or
 * a shoulder, its palm facing `palm` as nearly as that lets it, its wrist
 * turned `wristTurn` radians about its length.
 */
export type Coming = {
  at: Vec3;
  arm: Vec3;
  palm: Vec3;
  wristTurn?: number;
  side?: 'left' | 'right';
};

/** The axes of a hand `Coming` so. */
export function comingAxes({
  at,
  arm,
  palm: facing,
  wristTurn = 0,
  side = 'right',
}: Coming): Axes {
  const along = unit(minus(at, arm));
  const palm = unit(minus(facing, times(along, dot(facing, along))));
  const through = about(palm, along, wristTurn);
  return [
    along,
    side === 'right' ? cross(along, through) : cross(through, along),
    through,
  ];
}

/**
 * A hand of a body at `scale` with what it holds between its thumb and
 * forefinger, `shut` of the way closed, its sleeve running back to its arm.
 */
export function pinchingHand(
  coming: Coming,
  shut: number,
  scale: number,
  room: Room,
): Quad[] {
  const axes = comingAxes(coming);
  const { at, arm } = coming;
  const wrist = minus(at, times(inAxes(axes, PINCH_AT), scale * CM));
  return hand(wrist, axes, scale, room, {
    ...between(LOOSE, PINCH, shut),
    sleeve: Math.hypot(...minus(wrist, arm)) / (scale * CM),
  });
}

/** The way from the forefinger's pad to the thumb's in a hand of `axes`, unit. */
export const acrossPinch = (axes: Axes): Vec3 =>
  unit(inAxes(axes, minus(SHUT.thumb, SHUT.forefinger)));
