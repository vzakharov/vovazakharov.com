import {
  blended,
  cross,
  MATCHBOX,
  minus,
  plus,
  squared,
  type ThingAt,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import {
  LOOKED_OVER_BY,
  upToView,
  type View,
  type Viewing,
} from '../../../body';
import { fromEye } from './boxed';
import { leading, thingBetween } from './carried';
import type { Coming } from './coming';

/** Where the middle of a box looked at is held. */
const LOOKED_AT = { ahead: 0.046, right: 0, up: -0.002 } as const;
/** How far to a side of the eye the box comes, and a margin. */
const ASIDE = 0.65 * MATCHBOX.long;
/** The elbow of the hand that holds it there. */
const ELBOW: Vec3 = [0.03, -0.045, -0.07];
/** Where on the box from its middle that hand has it: towards its left end, and its lower edge. */
const HOLD = { left: 0.42 * MATCHBOX.long, down: 0.3 * MATCHBOX.wide } as const;

/**
 * How far the box is rocked about its long axis while it is up, as the tangent
 * of the lean: once back and once forth, so the one striking side and then the
 * other comes into sight, and the light runs over its label.
 */
const ROCKED = 0.28;

/** A matchbox, and the hand that has hold of it. */
type BoxHeld = { coming: Coming; at: ThingAt };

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
  const lean =
    ROCKED * Math.sin((2 * Math.PI * viewing.viewedFor) / LOOKED_OVER_BY);
  const faceward = unit(
    plus(unit(minus(view.eye, centred)), times(view.up, lean)),
  );
  const lengthwise = squared(view.right, faceward);
  const upward = cross(faceward, lengthwise);
  const hold = plus(
    centred,
    times(plus(times(lengthwise, HOLD.left), times(upward, HOLD.down)), -scale),
  );
  const viewed = { centred, lengthwise, faceward };
  return {
    coming: {
      ...coming,
      at: blended(coming.at, hold, up),
      arm: blended(coming.arm, from(ELBOW), up),
    },
    at: thingBetween(leading(at, viewed), viewed, up),
  };
}
