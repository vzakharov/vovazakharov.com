import {
  blended,
  type Facet,
  type Pose,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { viewOf } from '../../../body';
import { BALL_AT, OVER_BALL, padOf, PRESSING } from '../../../hand';
import { type Coming, fromEye, touchingHand } from '../../hold';

/** Where a panel has a stick and a button to touch, in its room's frame. */
export type Controls = {
  /** The middle of the stick's ball. */
  ball: Vec3;
  /** Where a finger on the button is, or waits over it. */
  fingertip: Vec3;
};

// Of a right arm, in the gaze's own axes — ahead, to the right, up — in room
// sides of a whole body, from the eye.

/** The elbow of who plays. */
const ELBOW: Vec3 = [0.01, 0.055, -0.1];
/** Where the hand hangs, out of sight, before it goes out to the panel. */
const HANGING: Vec3 = [0.05, 0.045, -0.11];

const PAD_AT = padOf(PRESSING, 0);

/**
 * The hands of who plays at a machine with their eye at `pose`, `raised` of the
 * way out to its panel, 0 to 1: the left over the stick's ball and wherever it
 * goes, the right with its forefinger at the button.
 */
export function handsPlaying(
  pose: Pose,
  { normal, room }: Facet,
  { ball, fingertip }: Controls,
  raised: number,
): Quad[] {
  if (raised <= 0) return [];
  const { scale } = pose;
  const from = fromEye(viewOf(pose), scale);
  const coming = (at: Vec3, side: 'left' | 'right'): Coming => {
    const own = ([ahead, aside, over]: Vec3): Vec3 =>
      from([ahead, side === 'right' ? aside : -aside, over]);
    return {
      at: blended(own(HANGING), at, raised),
      arm: own(ELBOW),
      palm: times(normal, -1),
      side,
    };
  };
  return [
    ...touchingHand(coming(ball, 'left'), OVER_BALL, BALL_AT, scale, room),
    ...touchingHand(coming(fingertip, 'right'), PRESSING, PAD_AT, scale, room),
  ];
}
