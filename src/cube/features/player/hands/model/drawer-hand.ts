import {
  MATCHBOX,
  type MatchboxAt,
  plus,
  type Pose,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { type Helped, viewOf } from '../../body';
import { fromEye, ON_BOX } from './boxed';
import { blended, type Coming, pinchingHand } from './pinch';

/** Where the right hand comes to a drawer from, and its elbow, the left one's as far to the left. */
const HELPER_FROM: Vec3 = [0.05, 0.09, -0.05];
const HELPER_ARM: Vec3 = [0.05, 0.1, -0.05];

/** The hand on `side` of a body at `pose` helping with the drawer of `box`. */
export function drawerHand(
  { centred, lengthwise }: MatchboxAt,
  { helping, drawn }: Helped,
  side: 'left' | 'right',
  pose: Pose,
): Quad[] {
  if (helping === 0) return [];
  const { n, x, y, scale } = pose;
  const view = viewOf(pose);
  const from = fromEye(view, scale);
  const sided = ([ahead, right, up]: Vec3): Vec3 =>
    from([ahead, side === 'right' ? right : -right, up]);
  /** The drawer's far end, which the hand has hold of. */
  const end = plus(
    centred,
    times(lengthwise, MATCHBOX.long * (0.46 + 0.88 * drawn) * scale),
  );
  const coming: Coming = {
    at: blended(sided(HELPER_FROM), end, helping),
    arm: sided(HELPER_ARM),
    palm: times(view.up, -1),
    side,
  };
  return pinchingHand(coming, ON_BOX, scale, { n, x, y });
}
