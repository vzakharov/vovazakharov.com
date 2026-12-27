import {
  type Axes,
  CM,
  cross,
  hand,
  HAND_LOOSE,
  HAND_PINCH,
  handAxes,
  type HandPose,
  heldBetween,
  inAxes,
  type Located,
  minus,
  padOf,
  plus,
  type Quad,
  type Room,
  squared,
  times,
  turnedAbout,
  unit,
  type Vec3,
  type WhichHand,
} from '@/cube/entities/world';

/** A hand `shut` of the way closed on what its thumb and forefinger hold. */
const pinched = (shut: number): HandPose =>
  heldBetween(HAND_LOOSE, HAND_PINCH, shut);

/** Where the thumb's and the forefinger's pads are, in a hand's axes, in cm, `shut` of the way closed. */
function padsAt(shut: number): { thumb: Vec3; forefinger: Vec3 } {
  const pose = pinched(shut);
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

/**
 * The shoulder a reaching arm comes from, and the elbow a raised one does: in
 * the gaze's own axes, ahead, to the right, up, in room sides of a whole body.
 */
export const SHOULDER: Vec3 = [0, 0.036, -0.04];
export const RAISED_ELBOW: Vec3 = [0.045, 0.032, -0.09];

/**
 * How a hand comes to what it holds at `at`: its arm from `arm`, an elbow or
 * a shoulder, its palm facing `palm` as nearly as that lets it, its wrist
 * turned `wristTurn` radians about its length.
 */
export type Coming = Located & {
  arm: Vec3;
  palm: Vec3;
  wristTurn?: number;
  side?: WhichHand;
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
  const palm = squared(facing, along);
  return handAxes(along, turnedAbout(palm, along, wristTurn), side);
}

/**
 * A hand of a body at `scale`, held as `pose`, whose own `spot`, in its axes
 * in cm, is where it comes to, its sleeve running back to its arm.
 */
export function touchingHand(
  coming: Coming,
  pose: HandPose,
  spot: Vec3,
  scale: number,
  room: Room,
): Quad[] {
  const axes = comingAxes(coming);
  const { at, arm } = coming;
  const wrist = minus(at, times(inAxes(axes, spot), scale * CM));
  return hand(wrist, axes, scale, room, {
    ...pose,
    sleeve: Math.hypot(...minus(wrist, arm)) / (scale * CM),
  });
}

/**
 * A hand of a body at `scale` with what it holds between its thumb and
 * forefinger, `shut` of the way closed, its sleeve running back to its arm.
 */
export const pinchingHand = (
  coming: Coming,
  shut: number,
  scale: number,
  room: Room,
): Quad[] => touchingHand(coming, pinched(shut), PINCH_AT, scale, room);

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
