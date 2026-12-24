import type { Location } from '@/cube/shared/backend-protocol';
import { roomAt, roomKey, suiteOf } from '@/cube/entities/world';

import {
  type Amid,
  isHunting,
  isWalk,
  isWary,
  type Life,
  type Owning,
  sampled,
} from '../../course';

const NONE: ReadonlySet<string> = new Set();

/**
 * The rooms, by key, that `life` keeps out of while `quarry` is in one of
 * their own: that one and all of theirs that adjoin it. None while they are
 * elsewhere, where a room of theirs is a room like any other.
 */
export function refugeOf(
  { refuge }: Life,
  { isOwn }: Owning,
  quarry: Location,
): ReadonlySet<string> {
  if (!refuge) return NONE;
  return new Set(
    suiteOf(roomAt(quarry.room), isOwn).map((room) => roomKey(room)),
  );
}

/** Whether `life` stands at `now` in its quarry's refuge, where it is to walk out: they bought the room it stood in, say. */
export function isTrespassing(life: Life, amid: Amid, now: number): boolean {
  const { quarry, plan } = life;
  if (quarry === null || !isHunting(life) || isWary(life, now)) return false;
  if (isWalk(plan.course)) return false;
  const { room } = sampled(plan.course, now);
  return amid.isOwn(room) && refugeOf(life, amid, quarry).has(room);
}
