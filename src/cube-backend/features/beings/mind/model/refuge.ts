import {
  type Passing,
  roomBefore,
  roomBeyond,
  roomKey,
} from '@/cube/entities/world';

import {
  grounded,
  isHunting,
  isWalk,
  isWary,
  type Life,
  type Owning,
  sampled,
  type WithSenses,
} from '../../course';

/**
 * Which of `steps` is the first to go into a room its quarry has bought from
 * one they have not, where a revenant is to stop; -1 for none.
 */
export const entryOn = ({ isOwn }: Owning, steps: readonly Passing[]): number =>
  steps.findIndex(
    (step) =>
      isOwn(roomKey(roomBeyond(step))) && !isOwn(roomKey(roomBefore(step))),
  );

/** The seconds one that is to leave keeps to what it has chosen. */
const SETTLES = 1;

/** Whether `life` stands at `now` in a room its quarry has bought, maybe round it, and is to walk out. */
export function isTrespassing(
  life: Life,
  { senses, isOwn }: Owning & WithSenses,
  now: number,
): boolean {
  const { course } = life.plan;
  if (!isHunting(life) || isWary(life, now) || isWalk(course)) return false;
  if (now < course.starts + 1000 * SETTLES) return false;
  return isOwn(grounded(senses, sampled(course, now)).room);
}
