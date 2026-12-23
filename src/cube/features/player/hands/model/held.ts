import {
  dot,
  pillOn,
  pillQuads,
  plus,
  type Pose,
  type Quad,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import {
  graspOf,
  rise,
  type Station,
  type Taking,
  type View,
  viewOf,
} from '../../body';
import { inAxes } from '../../hand';
import {
  blended,
  type Coming,
  comingAxes,
  PINCH_AXIS,
  pinchingHand,
} from './pinch';

// Where a station has the pill, the elbow or shoulder its arm comes from and
// the way its palm faces are in the gaze's own axes — ahead, to the right,
// up — in room sides of a whole body, from the eye.

/** Where the pill is held before the eyes, and at the mouth, under them. */
const BEFORE_EYES: Vec3 = [0.062, 0.006, -0.014];
const AT_MOUTH: Vec3 = [0.012, 0, -0.026];
/** Where the hand hangs, out of sight. */
const HANGING: Vec3 = [0.05, 0.03, -0.11];

/** The shoulder a reaching arm comes from, and the elbow a raised one does. */
export const SHOULDER: Vec3 = [0, 0.036, -0.04];
export const RAISED_ELBOW: Vec3 = [0.045, 0.032, -0.09];

/** Each station's pill, null on the shelf, which has its own, and whether its arm is raised. */
const STATIONS: Record<Station, { pill: Vec3 | null; raised: boolean }> = {
  down: { pill: HANGING, raised: false },
  shelf: { pill: null, raised: false },
  eyes: { pill: BEFORE_EYES, raised: true },
  mouth: { pill: AT_MOUTH, raised: true },
};

/**
 * A station's hand in the room's frame: where the pill is, where its arm
 * comes from, and the way its palm faces — down from a lowered arm, at the
 * eye from a raised one.
 */
function stationed(
  station: Station,
  { eye, ahead, right, up }: View,
  shelfAt: Vec3,
  scale: number,
): { pill: Vec3; arm: Vec3; palm: Vec3 } {
  const view = [ahead, right, up] as const;
  const from = (at: Vec3): Vec3 => plus(eye, times(inAxes(view, at), scale));
  const { pill, raised } = STATIONS[station];
  return {
    pill: pill === null ? shelfAt : from(pill),
    arm: from(raised ? RAISED_ELBOW : SHOULDER),
    palm: raised ? times(ahead, -1) : [0, -1, 0],
  };
}

/**
 * The hand of a body at `pose` taking its room's pill, and the pill once the
 * hand has it: a right hand, pinching, its arm running back out of sight.
 */
export function takingHand(
  pose: Pose,
  act: Taking & { actFor: number },
): Quad[] {
  const { n, x, y, scale } = pose;
  const room = { n, x, y };
  const { from, to, gone, pinch, wristTurn, holds } = graspOf(act);
  const onShelf = pillOn(act.shelf);
  const view = viewOf(pose);
  const [a, b] = [
    stationed(from, view, onShelf.centre, scale),
    stationed(to, view, onShelf.centre, scale),
  ];
  const pill = blended(a.pill, b.pill, gone);
  const coming: Coming = {
    at: pill,
    arm: blended(a.arm, b.arm, gone),
    palm: blended(a.palm, b.palm, gone),
    wristTurn,
  };
  const quads = pinchingHand(coming, pinch, scale, room);
  if (!holds) return quads;
  // The pill lies as the shelf has it while the hand is there, and as the
  // pinch has it away from it.
  const inHand = inAxes(comingAxes(coming), PINCH_AXIS);
  const lying = times(onShelf.axis, dot(onShelf.axis, inHand) < 0 ? -1 : 1);
  const settled =
    from === 'shelf'
      ? rise(gone, 0, 0.35)
      : to === 'shelf'
        ? 1 - rise(gone, 0.65, 1)
        : 1;
  return [
    ...quads,
    ...pillQuads(pill, unit(blended(lying, inHand, settled)), 1, room),
  ];
}
