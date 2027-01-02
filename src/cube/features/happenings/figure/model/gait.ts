import { clamp01, lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import { type Arm, ARM_DOWN } from './arm';
import type { Leg, Stance } from './body';

/** How fast a body goes, in its own room sides a second. */
export type Swift = { swiftness: number };

/**
 * How a body is moving over the ground: `footfalls` counts them, a whole
 * number at each and the left foot's at an even one.
 */
export type Gait = Swift & { footfalls: number };

/** Whatever gets about, and how. */
export type Afoot = { going: Gait };

export const IDLING: Gait = { footfalls: 0, swiftness: 0 };

/** The paces between which a walk turns into a run: a hunt's is still a walk. */
const BREAKS = { from: 0.38, to: 0.62 } as const;
/** The pace from which a walk's steps are full. */
const FULL = 0.2;

/** The share of a running step after which the body is off the ground. */
const LEAVES = 0.66;

/**
 * How a body at `gait` holds itself. A walk is a toy's, stiff arms and legs
 * swinging against each other from the shoulder and the hip, a foot always
 * down. A run is upright with high knees: each thigh in turn comes up level,
 * its shin hanging, over a straight leg, and the bent arms pump against them.
 */
export function strideOf({ footfalls, swiftness: pace }: Gait) {
  const runs = smoothstep(BREAKS.from, BREAKS.to, pace);
  const steps = clamp01(pace / FULL);
  /** Where a leg is in its two steps: 0 as its foot strikes, π as it leaves. */
  const cycle = (side: 0 | 1) => Math.PI * (footfalls + side);
  const leg = (side: 0 | 1): Leg => {
    const at = cycle(side);
    const raised = runs * Math.max(0, -Math.sin(at));
    return {
      thigh: steps * (lerp(0.42, 0.26, runs) * Math.cos(at) + 1.45 * raised),
      shinBack: steps * 1.65 * raised,
    };
  };
  const { splayed } = ARM_DOWN;
  const arm = (side: 0 | 1): Arm => {
    const at = cycle(side);
    const pumps = Math.sin(at);
    return {
      armSwing: steps * lerp(-0.42 * Math.cos(at), 0.85 * pumps - 0.1, runs),
      splayed,
      elbow: steps * runs * (1.35 + 0.5 * pumps),
    };
  };
  const airborne = ramp(footfalls - Math.floor(footfalls), LEAVES, 1);
  return {
    arms: [arm(0), arm(1)],
    legs: [leg(0), leg(1)],
    headTurn: 0,
    bowed: 0,
    lift: 0.05 * steps * runs * Math.sin(Math.PI * airborne),
  } satisfies Stance;
}
