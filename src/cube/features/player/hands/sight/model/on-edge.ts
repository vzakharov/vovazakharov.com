import {
  bentHand,
  blended,
  CM,
  HAND_LOOSE,
  handAxes,
  plus,
  type Pose,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { type Climbing, handsUpAt, viewOf } from '../../../body';
import { fromEye, SHOULDER } from '../../hold';

/** How far from each other the hands of a whole body go to an edge, each from the middle, in room sides. */
const APART = 0.036;
/** How far past the edge their wrists are, and how high over it, in centimetres. */
const WRIST = { past: 1, over: 2.6 };
/** Where they come from, out of sight: ahead of the eye, to each side, below. */
const FROM: Vec3 = [0.05, 0.05, -0.11];

/** Both hands of a body at `pose` on the edge it climbs over, flat on top of it, until it is over them. */
export function handsOnEdge(
  pose: Pose,
  { under, edge, climbsAt, actFor }: Climbing & { actFor: number },
): Quad[] {
  const up = handsUpAt(actFor);
  if (up === null) return [];
  const { scale } = under;
  const toward: Vec3 = [Math.cos(climbsAt), 0, Math.sin(climbsAt)];
  const right: Vec3 = [-toward[2], 0, toward[0]];
  const hanging = fromEye(viewOf(pose), scale);
  const [ahead, aside, below] = FROM;
  return (['left', 'right'] as const).flatMap((side) => {
    const out = side === 'right' ? 1 : -1;
    const on = plus(
      [edge.u, WRIST.over * CM * scale, edge.v],
      plus(
        times(toward, WRIST.past * CM * scale),
        times(right, out * APART * scale),
      ),
    );
    const [by, beside, over] = SHOULDER;
    return bentHand(
      blended(hanging([ahead, out * aside, below]), on, up),
      handAxes(toward, [0, -1, 0], side),
      hanging([by, out * beside, over]),
      scale,
      under,
      HAND_LOOSE,
    );
  });
}
