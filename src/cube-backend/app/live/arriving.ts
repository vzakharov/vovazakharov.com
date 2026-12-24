import { pick } from '@/kernel/shared/lib/collections';

import {
  type Location,
  type Owed,
  TAX_WAITS,
} from '@/cube/shared/backend-protocol';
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

import {
  type Due,
  type Floor,
  levied,
  type Order,
  readied,
  type Ready,
} from './orders';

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

/** What a page is told of `due` at `now`. */
const toldOf = ({ price, epochMs, back }: Due, now: number): Owed => ({
  on: 'teleportation',
  price,
  waitsMs: Math.max(0, epochMs - now),
  back: back.ashore ? null : back.pose,
});

/** What `account` is to pay for where it has turned up, as a page that says hello at `now` hears of it; null for nothing. */
export function owedBy(
  { owed }: Floor,
  account: string,
  now: number,
): Owed | null {
  const due = owed.get(account);
  return due === undefined ? null : toldOf(due, now);
}

/** Has `account` owe nothing, and be told so. */
function forgiven({ owed, tell }: Floor, account: string): void {
  if (owed.delete(account)) tell(account, { news: 'owed', owed: null });
}

/** Has `account` pay at `now` what it is to pay, if anything; one who has come to be short of it pays none of it. */
function settled(floor: Floor, account: string, now: number): void {
  const { owed, ledger, tell } = floor;
  const due = owed.get(account);
  if (due === undefined) return;
  owed.delete(account);
  const tax = { on: 'teleportation' as const, ...pick(due, 'price') };
  if (!levied(floor, account, tax)) tell(account, { news: 'owed', owed: null });
  else if (due.climbs) ledger.keepTax(account, now);
}

/** Has everybody pay whose tax has fallen due by `now`; answers with when the next one does, null for never. */
export function settledBy(floor: Floor, now: number): number | null {
  let next: number | null = null;
  for (const [account, { epochMs }] of floor.owed) {
    if (epochMs <= now) settled(floor, account, now);
    else next = Math.min(next ?? epochMs, epochMs);
  }
  return next;
}

/**
 * Has `account` owe the tax on turning up in the room of `key` by its address,
 * which is taken `TAX_WAITS` later: until then they may go back.
 *
 * A page says itself that a walk began at an address, and in which room: its
 * first load, a step back or forward in its history, an address put into it,
 * and a floor gone to by number. It says so once, on the first movement of
 * that walk that goes out, and so a socket opened again, a sign-in, a fall, a
 * portal, a trip to a room of one's own and a rising after a death are never
 * taken for one. Of the walks it does name, free are those to floor 1, which
 * is where the game begins, those of a player never seen before, and those
 * from about where they were last known. One to about where they came from the
 * last time is a way back, and that time is free as well; any other has them
 * pay for the last time at once. Whoever is short of the tax owes none
 * of it, and is where they are all the same. It climbs with each one paid in
 * the hour before `now`, but for coming to a room of one's own, which costs
 * the least there is and has none after it cost more.
 */
export function arrived(
  floor: Floor,
  account: string,
  was: Place | null,
  key: string,
  now: number,
): void {
  const { ledger, altered, owed, tell } = floor;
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
  const price = isHome
    ? HOME_TAX
    : teleportTaxAfter(ledger.taxesPaid(account, now));
  if (ledger.pocketOf(account).balance < price) return;
  const due = {
    price,
    climbs: !isHome,
    epochMs: now + 1000 * TAX_WAITS,
    back: was,
  };
  owed.set(account, due);
  tell(account, { news: 'owed', owed: toldOf(due, now) });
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
 * What `readied` has of `order`, and the way back. Whoever has done anything
 * else where they turned up has come to stay, and pays for it at once.
 */
export async function readiedWhere(order: Order, floor: Floor): Promise<Ready> {
  if (order.do === 'back') return goingBack(floor);
  const ready = await readied(order, floor);
  return (orderer) => {
    const denied = ready(orderer);
    if (denied === null) settled(floor, orderer.account, orderer.epochMs);
    return denied;
  };
}
