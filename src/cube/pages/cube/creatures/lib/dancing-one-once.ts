import { clamp01 } from '@/scene/shared/lib/ease';

import { FEET_PIXEL } from './dancing-one-feet';
import { type Number, swaying, taps, TO_DOOR } from './dancing-one-numbers';
import { bodyOn, feetBetween, feetOn, moved, PIXEL } from './dancing-one-pose';
import {
  dancing,
  during,
  easing,
  type Stepped,
  TAP_EVERY,
  walking,
} from './dancing-one-steps';
import { penAt } from './dancing-one-title';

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
  const going = easing(t, 9, 14) * (1 - easing(t, ends - 4, ends));
  const way = 2 * Math.PI * ((t - 9) / 22);
  // As many whole turns as there is time for, so that it ends as it began.
  const turning = clamp01((t - 12) / (ends - 14));
  const turnAt = turning * Math.round((ends - 14) / 9);
  const spun = Math.floor(turnAt) + easing(turnAt % 1, 0.62, 1);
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
    t < lasts / 2 ? 1 - easing(t, 1, 5) : easing(t, leaves, leaves + 2);
  const feet = moved(
    feetBetween(under, feetOn(front, { dip: 90 * bows }), away),
    limbs,
  );
  return { body, feet, struck: taps(steps, t, feet, 0.6) };
};

/** How much of the title is written `t` seconds into the number that is. */
export const titleWritten = (t: number, lasts: number): number =>
  clamp01((t - 2) / (lasts - 14));

/** The first thing out of the paper: the feet write what it is called on the floor, a toe for a pen, and it reads along. */
export const title: Number = ({ sec: t, outOf: lasts, throws }) => {
  const { at, isDown } = penAt(titleWritten(t, lasts));
  const isWriting = t > 2 && t < lasts - 12;
  const steps = (beat: number): Stepped | null =>
    beat * TAP_EVERY > lasts - 11 ? throws.step(beat) : null;
  const scribbles = Math.sin(t * 9) * (isWriting ? 1 : 0);
  // The toe is what writes, so the rest of them is a little behind it.
  const feet = moved(feetOn({ u: at[0], v: at[1] + 0.024, yaw: TO_DOOR }), {
    ...dancing(steps, t),
    ...(isWriting
      ? {
          leftUp: 16 + 10 * scribbles,
          rightUp: isDown ? 0 : 22,
          leftAside: 14 * scribbles,
        }
      : {}),
  });
  const proud = during(t, [lasts - 11, lasts - 9.5, lasts - 3, lasts - 1]);
  const along = (at[0] - 0.47) / 0.27;
  const body = bodyOn(
    { u: 0.5, v: 0.52, yaw: TO_DOOR + 0.35 * along },
    {
      ...swaying(t),
      lean: -0.05 * along,
      nod: 0.32 * (1 - proud),
      bow: 0.05,
      leftSleeve: 0.45 * proud,
      rightSleeve: -0.6 + 0.8 * proud,
    },
  );
  return { body, feet, struck: taps(steps, t, feet) };
};
