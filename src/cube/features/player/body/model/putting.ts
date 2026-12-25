import { pick } from '@/kernel/shared/lib/collections';

import type { Gazing, Pose, Posed, Vec3 } from '@/cube/entities/world';

import { gazeBetween } from './arm';
import { rise } from './ease';
import type { Acting } from './player';
import type { Told } from './step';

/** An act that puts what is in the hands to something, and asks the world of it there. */
type Put = Acting<'lighting' | 'pinning'>['act'];

/** Seconds what is in the hands takes to the thing, and back. */
const CARRY_TIME = 0.6;
/** Seconds it is held there at the least, answered or not. */
const HELD_TO = 0.5;

/** The start of an act that puts what a body at `pose` has in its hands to `to`, looking to `aim`. */
export const setOut = (
  { yaw, elevation }: Pose,
  to: Vec3,
  aim: Gazing,
  isReady: boolean,
) => ({
  stage: isReady ? ('reaching' as const) : ('readying' as const),
  actFor: 0,
  yaw,
  elevation,
  aim,
  to,
  isDone: false,
});

/** How far out to the thing the hands of a body putting something to it are, 0 to 1. */
export function outOf({ stage, actFor: t }: Put): number {
  if (stage === 'readying') return 0;
  if (stage === 'touching') return 1;
  const share = rise(t, 0, CARRY_TIME);
  return stage === 'reaching' ? share : 1 - share;
}

/**
 * `act` and the pose of its body `dt` seconds on, the act null once it is over:
 * its feet are rooted and its gaze goes to the thing and stays there, while
 * what is in the hands is put to it once it `isReady`, held there until the
 * world has `told` something, whatever that is, and taken back.
 */
export function putFurther<A extends Put>(
  pose: Pose,
  act: A,
  told: Told | null,
  isReady: boolean,
  dt: number,
): Posed & { act: A | null } {
  const { stage, actFor, aim, yaw, elevation } = act;
  const t = actFor + dt;
  if (stage === 'withdrawing' && t >= CARRY_TIME) return { pose, act: null };
  const next =
    stage === 'readying' && isReady
      ? 'reaching'
      : stage === 'reaching' && t >= CARRY_TIME
        ? 'touching'
        : stage === 'touching' && t >= HELD_TO && told !== null
          ? 'withdrawing'
          : stage;
  const gaze =
    stage === 'readying' || stage === 'reaching'
      ? gazeBetween({ yaw, elevation }, aim, rise(t, 0, CARRY_TIME))
      : aim;
  const moved = { ...pose, ...gaze };
  return {
    pose: moved,
    act:
      next === stage
        ? { ...act, actFor: t }
        : {
            ...act,
            ...pick(moved, 'yaw', 'elevation'),
            stage: next,
            actFor: 0,
            isDone: next === 'withdrawing' && told === 'done',
          },
  };
}
