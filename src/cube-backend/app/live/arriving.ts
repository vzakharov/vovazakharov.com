import type { Location } from '@/cube/shared/backend-protocol';
import { RUN_SPEED } from '@/cube/shared/lib/body';
import {
  isTaxWaived,
  type Levy,
  parent,
  type Room,
  roomAt,
  straightSteps,
  taxOf,
} from '@/cube/entities/world';

import type { Place } from '@/cube-backend/entities/ledger';

import { claiming, following, hearing, redeeming, sharing } from './cubons';
import { forgiven, owes, settled } from './dues';
import type { Floor, Ready } from './floor';
import { type Errand, readied } from './orders';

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
 * Has `account` owe the tax on turning up in the room of `key` by its address,
 * which is taken `TAX_WAITS` later: until then they may go back.
 *
 * It is the page that says a walk began at an address, once, on the first
 * movement of it that goes out, so a socket opened again, a sign-in, a fall, a
 * portal, a trip home and a rising are never taken for one. A walk to about
 * where they came from the last time is a way back, and that time is free as
 * well; any other has them pay for the last time at once.
 */
export function arrived(
  floor: Floor,
  account: string,
  was: Place | null,
  key: string,
  now: number,
): void {
  const { ledger, altered, owed } = floor;
  const room = roomAt(key);
  if (was !== null && isStray(roomAt(was.pose.room), room)) return;
  const last = owed.get(account);
  if (last !== undefined && isStray(roomAt(last.back.pose.room), room)) {
    forgiven(floor, account);
    return;
  }
  settled(floor, account, now);
  if (room.n === 1 || was === null) return;
  const isHome = altered().sold.get(key)?.owner === account;
  const lately = isHome ? 0 : ledger.taxesPaid(account, now);
  const levy: Levy = { on: 'teleportation', lately };
  if (ledger.pocketOf(account).balance < taxOf(levy)) return;
  owes(floor, account, { levy, climbs: !isHome, back: was }, now);
}

/** Has a player who has turned up somewhere be back where they were, and owe nothing for it. */
const goingBack =
  (floor: Floor): Ready =>
  ({ account }) => {
    const due = floor.owed.get(account);
    if (due === undefined) return 'nothing-there';
    forgiven(floor, account);
    floor.carry(account, due.back.pose);
    return null;
  };

/**
<<<<<<< HEAD
 * What `readied` has of an `order` of `account`'s, the way back, and all that is
 * done with a cubon. Whoever has done anything else where they turned up has
 * come to stay, and pays for it at once.
=======
 * What `readied` has of `order`, and the way back. Whoever has done anything
 * else where they turned up has come to stay, and pays for it at once, unless
 * what they did cost them so much that the tax `isTaxWaived`.
>>>>>>> origin/claude/creatures-roam-xqpryp
 */
export async function readiedWhere(
  order: Errand,
  floor: Floor,
  account: string,
): Promise<Ready> {
  if (order.do === 'back') return goingBack(floor);
  if (order.do === 'share') return sharing(order, floor, account);
  if (order.do === 'claim') return claiming(order, floor);
  if (order.do === 'follow') return following(order, floor);
  if (order.do === 'heard') return hearing(order, floor);
  if (order.do === 'redeem') return redeeming(order, floor);
  const ready = await readied(order, floor);
  return (orderer) => {
<<<<<<< HEAD
    const answer = ready(orderer);
    if (answer === null) settled(floor, orderer.account, orderer.epochMs);
    return answer;
=======
    const { account, epochMs } = orderer;
    const balance = (): number => floor.ledger.pocketOf(account).balance;
    const had = balance();
    const denied = ready(orderer);
    if (denied !== null) return denied;
    if (isTaxWaived(had - balance())) forgiven(floor, account);
    else settled(floor, account, epochMs);
    return null;
>>>>>>> origin/claude/creatures-roam-xqpryp
  };
}
