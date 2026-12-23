import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { type Arm, ARM_DOWN, type Stance } from './body';

/** How fast a body goes, in its own room sides a second. */
export type Swift = { swiftness: number };

/**
 * How a body is moving over the ground: `footfalls` counts them, a whole
 * number at each and the left foot's at an even one.
 */
export type Gait = Swift & { footfalls: number };

export const IDLING: Gait = { footfalls: 0, swiftness: 0 };

/** The paces between which a walk turns into a run: a hunt's is still a walk. */
const BREAKS = { from: 0.38, to: 0.62 } as const;
/** The pace from which a walk's steps are full. */
const FULL = 0.2;

/**
 * How a body at `gait` holds itself: a toy's stride, its stiff arms and legs
 * swinging against each other from the shoulder and the hip. A walk strikes
 * the ground with its legs apart and always has a foot down; a run swings
 * them wide, both feet off the ground, and comes down on them together.
 */
export function strideOf({ footfalls, swiftness: pace }: Gait) {
  const runs = smoothstep(BREAKS.from, BREAKS.to, pace);
  const steps = clamp01(pace / FULL);
  /** The left leg's place in its swing, -1 to 1: the right one's is opposite. */
  const swing = steps * Math.cos(Math.PI * (footfalls + 0.5 * runs));
  const { splayed } = ARM_DOWN;
  const arm = (side: 1 | -1): Arm => ({
    armSwing: -side * lerp(0.42, 1.2, runs) * swing,
    splayed,
  });
  const leg = lerp(0.42, 0.95, runs) * swing;
  return {
    arms: [arm(1), arm(-1)],
    legs: [leg, -leg],
    headTurn: 0,
    bowed: 0,
    springs: runs,
  } satisfies Stance;
}
