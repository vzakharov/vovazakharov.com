import type { Location } from '@/cube/shared/backend-protocol';
import { RUN_SPEED } from '@/cube/shared/lib/body';
import {
  HOME_TAX,
  parent,
  type Room,
  roomAt,
  straightSteps,
  teleportTaxAfter,
} from '@/cube/entities/world';

import type { Place } from '@/cube-backend/entities/ledger';

import { type Floor, levied } from './orders';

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
function isStray(was: Room, room: Room): boolean {
  const lifted = (each: Room, n: number) => (each.n > n ? parent(each) : each);
  if (Math.abs(was.n - room.n) > 1) return false;
  const n = Math.min(was.n, room.n);
  return straightSteps(lifted(was, n), lifted(room, n)) <= STRAYS;
}

/**
 * Has `account` pay for turning up in the room of `key` by its address.
 *
 * A page says itself that a walk began at an address, and in which room: its
 * first load, a step back or forward in its history, an address put into it,
 * and a floor gone to by number. It says so once, on the first movement of
 * that walk that goes out, and so a socket opened again, a sign-in, a fall, a
 * portal, a trip to a room of one's own and a rising after a death are never
 * taken for one. Of the walks it does name, free are those to floor 1, which
 * is where the game begins, those of a player never seen before, and those
 * from about where they were last known. Whoever is short of the tax pays none
 * of it, and is where they are all the same. It climbs with each one paid in
 * the hour before `now`, but for coming to a room of one's own, which costs
 * the least there is and has none after it cost more.
 */
export function taxed(
  floor: Floor,
  account: string,
  was: Place | null,
  key: string,
  now: number,
): void {
  const { ledger, altered } = floor;
  const room = roomAt(key);
  if (room.n === 1 || was === null) return;
  if (isStray(roomAt(was.pose.room), room)) return;
  const isHome = altered().sold.get(key)?.owner === account;
  const price = isHome
    ? HOME_TAX
    : teleportTaxAfter(ledger.taxesPaid(account, now));
  const isPaid = levied(floor, account, { on: 'teleportation', price });
  if (isPaid && !isHome) ledger.keepTax(account, now);
}
