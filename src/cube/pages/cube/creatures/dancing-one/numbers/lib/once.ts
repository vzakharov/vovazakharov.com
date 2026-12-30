import { clamp01, smoothstep } from '@/scene/shared/lib/ease';

import {
  bodyOn,
  FEET_PIXEL,
  feetBetween,
  feetOn,
  moved,
  PIXEL,
} from '../../figure';
import { type Number, taps, TO_DOOR } from './stage';
import { dancing, during, type Stepped, TAP_EVERY, walking } from './steps';

/** How far out of its own stance each foot stands to be under a trouser leg, and how high that lifts the trousers. */
const WORN = { aside: 64, high: 40 * FEET_PIXEL };

/** Once a night the feet get in under its trousers, and for as long as that lasts there is one that dances. */
export const asOne: Number = ({ sec: t, outOf: lasts, throws }) => {
  const [ends, leaves] = [lasts - 11, lasts - 8];
  const worn = during(t, [5.5, 7.5, ends + 1, leaves]);
  const steps = (beat: number): Stepped | null => {
    const at = beat * TAP_EVERY;
    if (at < 4.5) return walking(beat);
    return at > 8 && at < ends ? throws.step(beat) : null;
  };
  const isUnder = t > 5.5 && t < leaves;
  const going = smoothstep(9, 14, t) * (1 - smoothstep(ends - 4, ends, t));
  const way = 2 * Math.PI * ((t - 9) / 22);
  // As many whole turns as there is time for, so that it ends as it began.
  const turning = clamp01((t - 12) / (ends - 14));
  const turnAt = turning * Math.round((ends - 14) / 9);
  const spun = Math.floor(turnAt) + smoothstep(0.62, 1, turnAt % 1);
  const bows = during(t, [lasts - 5, lasts - 4, lasts - 3, lasts - 1.5]);
  const stand = {
    u: 0.5 + 0.13 * Math.sin(way) * going,
    v: 0.4 + 0.05 * Math.sin(2 * way) * going,
    yaw: TO_DOOR + 2 * Math.PI * spun,
  };
  const limbs = dancing(steps, t);
  const beaten = Math.sin((Math.PI * t) / TAP_EVERY) ** 2;
  const swing = Math.sin((Math.PI * t) / (2 * TAP_EVERY)) * worn;
  const lit = during(t, [6, 9, ends + 1, leaves]);
  const body = moved(
    bodyOn(stand, {
      up: WORN.high * worn,
      leftSleeve: lit * (0.35 + 0.4 * swing),
      rightSleeve: -0.55 * (1 - lit) + lit * (0.05 - 0.35 * swing),
      lean: 0.07 * swing,
      nod: -0.1 * lit + 0.09 * beaten * lit + 0.45 * bows,
      bow: 0.34 * bows,
    }),
    isUnder
      ? Object.fromEntries(
          Object.entries(limbs).map(([limb, by]) => [
            limb,
            (by * worn * FEET_PIXEL) / PIXEL,
          ]),
        )
      : {},
  );
  const front = { ...stand, v: 0.22, yaw: TO_DOOR };
  const under = feetOn(stand, {
    leftAside: WORN.aside * worn,
    rightAside: WORN.aside * worn,
  });
  const away =
    t < lasts / 2 ? 1 - smoothstep(1, 5, t) : smoothstep(leaves, leaves + 2, t);
  const feet = moved(
    feetBetween(under, feetOn(front, { dip: 90 * bows }), away),
    limbs,
  );
  return { body, feet, struck: taps(steps, t, feet, 0.6) };
};
