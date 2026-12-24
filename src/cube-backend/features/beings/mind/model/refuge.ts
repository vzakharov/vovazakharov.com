import { roomBeyond, roomKey } from '@/cube/entities/world';

import {
  isHunting,
  isWalk,
  isWary,
  type Life,
  type Owning,
  type Passing,
  roomBefore,
  sampled,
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

/** Whether `life` stands at `now` in a room its quarry has bought, where it is to walk out: they bought it round it, say. */
export function isTrespassing(
  life: Life,
  { isOwn }: Owning,
  now: number,
): boolean {
  const { course } = life.plan;
  if (!isHunting(life) || isWary(life, now) || isWalk(course)) return false;
  if (now < course.starts + 1000 * SETTLES) return false;
  return isOwn(sampled(course, now).room);
}
