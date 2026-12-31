import type { Location } from '@/cube/shared/backend-protocol';
import { RUN_SPEED } from '@/cube/shared/lib/body';
import {
  parent,
  type Room,
  roomAt,
  straightSteps,
} from '@/cube/entities/world';

/** How often a player on the move has their place written down, at most, in milliseconds. */
const KEPT_MS = 10_000;

/**
 * How many rooms from where they were last written down a player may be, all
 * the same floor: as far as a run goes before they are written down again, and
 * the room they are in the middle of.
 */
const STRAYS = BigInt(Math.ceil((RUN_SPEED * KEPT_MS) / 1000) + 1);

/**
 * Whether a place just come to is written down at once, `was` being the one
 * before it: a fall or a portal is, or else one more of them before the
 * next would leave the player further than `isStray` allows for.
 */
export function isKept(
  was: Location | undefined,
  now: Location,
  sinceMs: number,
): boolean {
  if (was?.room === now.room) return false;
  if (was === undefined || sinceMs >= KEPT_MS) return true;
  const [from, to] = [roomAt(was.room), roomAt(now.room)];
  return from.n !== to.n || straightSteps(from, to) > 1n;
}

/**
 * Whether a player last known in `was` may have walked on to `room`, or back
 * from it, with nobody told: a few rooms off, or as few off right over or
 * under it, since an address is written only once a fall has landed.
 */
export function isStray(was: Room, room: Room): boolean {
  const lifted = (each: Room, n: number) => (each.n > n ? parent(each) : each);
  if (Math.abs(was.n - room.n) > 1) return false;
  const n = Math.min(was.n, room.n);
  return straightSteps(lifted(was, n), lifted(room, n)) <= STRAYS;
}
