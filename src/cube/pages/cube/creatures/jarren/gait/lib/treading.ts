import { lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import { yawBetween } from '@/cube/shared/lib/turn';

import { gapBetween, movedBy } from '../../../roam';
import {
  type Bearing,
  heelUp,
  HER_PIXEL,
  HER_STRIDE,
  type OnMark,
  posed,
  type Side,
  STOOD,
  toeUp,
} from '../../figure';
import { facedWith, type Stance } from './feet';
import type { Step } from './steps';

/** Herself somewhere, held somehow. */
export type Held = OnMark & { pose: Bearing };

/** The share of a step a foot is lifted at, and is down again at. */
const FOOT_UP = 0.08;
export const FOOT_DOWN = 0.86;

/** How high a foot goes at a step, and the one that kicks a door open, in pixels. */
export const FOOT_HIGH = { step: 105, kick: 330 };

/** 0 at both ends of a stretch and 1 half way through it. */
const arch = (share: number): number => Math.sin(Math.PI * share);

/** What her head and the arch under it do for her to look `off` the way she faces, in radians: as far as a neck goes, and for somebody behind her nothing. */
const lookingOff = (off: number): Partial<Bearing> => ({
  turn: -1.05 * Math.sin(off),
  twist: -0.22 * Math.sin(off),
});

/** What her body does for her feet to be where they are, so far `apart` in room sides. */
const feetApart = (apart: number): Partial<Bearing> => {
  const each = (HER_STRIDE - apart) / 2 / HER_PIXEL;
  return { leftAlong: each, rightAlong: -each };
};

/** Her standing so, when she is at no step. */
export const heldIn = ({ u, v, yaw, headYaw }: Stance): Held => ({
  mark: { u, v, yaw },
  pose: posed(STOOD, lookingOff(headYaw - yaw)),
});

/** What `side`'s foot does in the air, by the `share` of its time there it has been. */
function lifted(side: Side, share: number, high: number): Partial<Bearing> {
  // The heel is off the floor first, and is what comes down first.
  const tip = 0.42 * Math.sin(2 * Math.PI * share) * (1 - 0.4 * share);
  const tipped = tip > 0 ? heelUp(side, tip) : toeUp(side, -tip);
  const up = `${side}Up` as const;
  return { ...tipped, [up]: (tipped[up] ?? 0) + high * arch(share) };
}

/** How she is at so much of a `step`, whose foot goes so `high`. */
export function treadAt(step: Step, share: number, high: number): Held {
  const { side, about, starts, by, far, headYaw } = step;
  const inAir = ramp(share, FOOT_UP, FOOT_DOWN);
  const round = smooth(inAir);
  const way = starts + by * round;
  const [before, midway, after] = far;
  const straight = lerp(before, after, round);
  const apart = straight + (midway - (before + after) / 2) * arch(inAir) ** 1.5;
  const foot = movedBy(about, apart, way);
  const yaw = facedWith(side, way);
  const rounds = (by / Math.PI) * arch(inAir);
  const onLeft = side === 'right' ? -1 : 1;
  const mark = {
    u: (about.u + foot.u) / 2,
    v: (about.v + foot.v) / 2,
    yaw,
  };
  const held = posed(
    STOOD,
    feetApart(gapBetween(about, foot)),
    lifted(side, inAir, high),
    lookingOff(yawBetween(...headYaw, smooth(share)) - yaw),
    {
      hipsAlong: onLeft * 60 * arch(inAir),
      hipsUp: 14 * arch(inAir),
      lean: onLeft * 0.09 * arch(inAir),
      bow: 0.07 * arch(inAir),
      swing: 70 * rounds,
      fly: 34 * Math.abs(rounds),
    },
  );
  return { mark, pose: held };
}
