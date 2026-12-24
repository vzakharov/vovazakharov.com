import {
  MATCHBOX,
  type MatchboxAt,
  minus,
  plus,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import { type View, type Viewing, viewOver } from '../../body';
import { boxBetween, fromEye, squared } from './boxed';
import { blended, type Coming } from './pinch';

/** Where the middle of a box looked at is held, a little to the left, its drawer coming out on the right. */
const LOOKED_AT = { ahead: 0.046, right: -0.009, up: -0.002 } as const;
/** How far to a side of the eye the box and its open drawer come, and a margin. */
const ASIDE = 0.023;
/** The elbow of the hand that holds it there. */
const ELBOW: Vec3 = [0.03, -0.045, -0.07];
/** Where on the box from its middle that hand has it: towards its left end, and its lower edge. */
const HOLD = { left: 0.42 * MATCHBOX.long, down: 0.3 * MATCHBOX.wide } as const;

/** How far the box is turned about, side to side, for the light to run over its label, and how fast. */
const TURNED = { by: 0.24, pace: 2.4 } as const;

/** A matchbox, and the hand that has hold of it. */
type BoxHeld = { coming: Coming; at: MatchboxAt };

/**
 * The box that rests in the left hand as `rest`, of a body at `scale` that sees
 * by `view`, on its way up to where it is looked at: square to the eye, its
 * label the right way up, and as far off as it takes for all of it to be on a
 * screen that shows `halfAcross` to each side per unit ahead.
 */
export function lookedOver(
  { coming, at }: BoxHeld,
  viewing: Viewing,
  view: View,
  scale: number,
  halfAcross: number,
): BoxHeld {
  const { up } = viewOver(viewing);
  const from = fromEye(view, scale);
  const { ahead, right, up: over } = LOOKED_AT;
  const centred = from([Math.max(ahead, ASIDE / halfAcross), right, over]);
  const turn = TURNED.by * Math.sin(viewing.viewedFor * TURNED.pace);
  const labelward = unit(
    plus(unit(minus(view.eye, centred)), times(view.right, turn)),
  );
  const lengthwise = squared(view.right, labelward);
  const hold = plus(
    centred,
    times(
      plus(times(lengthwise, HOLD.left), times(view.up, HOLD.down)),
      -scale,
    ),
  );
  return {
    coming: {
      ...coming,
      at: blended(coming.at, hold, up),
      arm: blended(coming.arm, from(ELBOW), up),
    },
    at: boxBetween(at, { centred, lengthwise, labelward }, up),
  };
}
