import {
  type Axes,
  CM,
  hand,
  handAxes,
  type HandPose,
  inAxes,
  type Located,
  minus,
  PINCH_AT,
  pinched,
  type Quad,
  type Room,
  squared,
  times,
  turnedAbout,
  unit,
  type Vec3,
  type WhichHand,
} from '@/cube/entities/world';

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
