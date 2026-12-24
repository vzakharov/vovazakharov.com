import {
  MATCHBOX,
  type MatchboxAt,
  minus,
  plus,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import { upToView, type View, type Viewing } from '../../../body';
import { boxBetween, fromEye, squared } from './boxed';
import { blended, type Coming } from './pinch';

/** Where the middle of a box looked at is held. */
const LOOKED_AT = { ahead: 0.046, right: 0, up: -0.002 } as const;
/** How far to a side of the eye the box comes, and a margin. */
const ASIDE = 0.65 * MATCHBOX.long;
/** The elbow of the hand that holds it there. */
const ELBOW: Vec3 = [0.03, -0.045, -0.07];
/** Where on the box from its middle that hand has it: towards its left end, and its lower edge. */
const HOLD = { left: 0.42 * MATCHBOX.long, down: 0.3 * MATCHBOX.wide } as const;

/**
 * How the box is turned about while it is up: swaying side to side at `pace`,
 * nodding twice to each sway, which makes a loose figure of eight of it, and
 * rolled in the hand after the sway. The light runs over its label, and its
 * striking side comes into sight and goes again.
 */
const TURNED = { sway: 0.34, nod: 0.2, roll: 0.1, pace: 2.5 } as const;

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
  const up = upToView(viewing);
  const from = fromEye(view, scale);
  const { ahead, right, up: over } = LOOKED_AT;
  const centred = from([Math.max(ahead, ASIDE / halfAcross), right, over]);
  const t = viewing.viewedFor * TURNED.pace;
  const labelward = unit(
    plus(
      unit(minus(view.eye, centred)),
      plus(
        times(view.right, TURNED.sway * Math.sin(t)),
        times(view.up, TURNED.nod * Math.sin(2 * t)),
      ),
    ),
  );
  const lengthwise = squared(
    plus(view.right, times(view.up, TURNED.roll * Math.sin(t - 0.6))),
    labelward,
  );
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
