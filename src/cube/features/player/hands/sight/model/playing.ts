import {
  plus,
  type Pose,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { viewOf } from '../../../body';
import { BALL_AT, OVER_BALL, padOf, PRESSING } from '../../../hand';
import { type Coming, fromEye, touchingHand } from '../../hold';

/** Where a machine's stick and button are, in its room's frame. */
export type Controls = {
  /** The middle of the stick's ball. */
  ball: Vec3;
  /** Where a finger on the button is, or waits over it. */
  fingertip: Vec3;
  /** The way the panel faces, unit. */
  faces: Vec3;
};

/** The right elbow of who plays: in the gaze's own axes, in room sides of a whole body. */
const ELBOW: Vec3 = [0.01, 0.055, -0.1];

/** How far under the panel the hands are before they come up to it. */
const LOWERED = 0.07;

const PAD_AT = padOf(PRESSING, 0);

/**
 * The hands of who plays at a machine with their eye at `pose`, `raised` of the
 * way up to its panel, 0 to 1: the left over the stick's ball and wherever it
 * goes, the right with its forefinger at the button.
 */
export function handsPlaying(
  pose: Pose,
  { ball, fingertip, faces }: Controls,
  raised: number,
): Quad[] {
  if (raised <= 0) return [];
  const { n, x, y, scale } = pose;
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  const sunk = times(view.up, (raised - 1) * LOWERED * scale);
  const coming = (at: Vec3, side: 'left' | 'right'): Coming => {
    const [ahead, aside, over] = ELBOW;
    const elbow = from([ahead, side === 'right' ? aside : -aside, over]);
    return {
      at: plus(at, sunk),
      arm: plus(elbow, sunk),
      palm: times(faces, -1),
      side,
    };
  };
  const room = { n, x, y };
  return [
    ...touchingHand(coming(ball, 'left'), OVER_BALL, BALL_AT, scale, room),
    ...touchingHand(coming(fingertip, 'right'), PRESSING, PAD_AT, scale, room),
  ];
}
