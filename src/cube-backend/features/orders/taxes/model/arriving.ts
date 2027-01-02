import { pick } from '@/kernel/shared/lib/collections';
import type { WithKey } from '@/kernel/shared/typings';

import {
  type Location,
  type Owed,
  TAX_WAITS,
} from '@/cube/shared/backend-protocol';
import {
  boughtFirst,
  isTaxWaived,
  type Levy,
  roomAt,
  roomKey,
  standsOn,
  taxOf,
  turnsIn,
} from '@/cube/entities/world';

import type { Place } from '@/cube-backend/entities/ledger';

import {
  doored,
  type Due,
  type Floor,
  levied,
  type Orderer,
  type Ready,
  type Tax,
  taxedBy,
} from '../../floor';
import { isStray } from './straying';

/** What a page is told of `due` at `now`. */
const toldOf = ({ levy, epochMs, back, isWaived }: Due, now: number): Owed => ({
  ...taxedBy(levy),
  waitsMs: Math.max(0, epochMs - now),
  back: back.ashore ? null : back.pose,
  ...(isWaived === true && { isWaived }),
});

/** What `account` is to pay for where it has turned up, as a page that says hello at `now` is told. */
export function owedBy(
  { owed }: Floor,
  account: string,
  now: number,
): Owed | null {
  const due = owed.get(account);
  return due === undefined ? null : toldOf(due, now);
}

/** Has `account` owe `tax`, which falls due `TAX_WAITS` after `now`, and be told so. */
function owes(
  { owed, tell }: Floor,
  account: string,
  tax: Tax,
  now: number,
): void {
  const due = { ...tax, epochMs: now + 1000 * TAX_WAITS };
  owed.set(account, due);
  tell(account, { news: 'owed', owed: toldOf(due, now) });
}

/**
 * Has `account` owe nothing for the way it was brought where it is at `now`,
 * and be told what that would have been: for as long as a tax waits, it may
 * still go `back`.
 */
export function waived(
  floor: Floor,
  account: string,
  back: Place,
  now: number,
): void {
  const lately = floor.ledger.taxesPaid(account, now);
  const levy = { on: 'teleportation', lately } as const;
  owes(floor, account, { levy, climbs: false, back, isWaived: true }, now);
}

/** Has whoever gives an order stand at `pose` for nothing, free to go back for a while; whoever is in that room stays where they stand. */
export function brought(
  floor: Floor,
  { account, at, epochMs }: Orderer,
  pose: Location,
): void {
  const left = at ?? floor.ledger.placeOf(account);
  if (left?.pose.room === pose.room) return;
  floor.carry(account, pose);
  if (left !== null) waived(floor, account, left, epochMs);
}

/** Has `account` owe nothing, and be told so. */
function forgiven({ owed, tell }: Floor, account: string): void {
  if (owed.delete(account)) tell(account, { news: 'owed', owed: null });
}

/** Has `account` pay at `now` what it is to pay, if anything: nothing, once it is short of it or that is waived. */
export function settled(floor: Floor, account: string, now: number): void {
  const { owed, ledger, tell } = floor;
  const due = owed.get(account);
  if (due === undefined) return;
  owed.delete(account);
  const isPaid = due.isWaived !== true && levied(floor, account, due.levy);
  if (!isPaid) tell(account, { news: 'owed', owed: null });
  else if (due.climbs) ledger.keepTax(account, now);
}

/**
 * Has whoever did something else where they turned up have come to stay. They
 * pay for it at once, unless what they did cost them so much, `spent` cubles,
 * that the tax `isTaxWaived`.
 */
export function stayed(
  floor: Floor,
  { account, epochMs }: Orderer,
  spent: number,
): void {
  if (isTaxWaived(spent)) forgiven(floor, account);
  else settled(floor, account, epochMs);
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

/** A walk begun by an address: the key of the room it names, and where the walk is by now. */
type Begun = WithKey & { stood: Location };

/**
 * Has `account` owe the tax on turning up in the room `begun` names, by its
 * address. It is taken `TAX_WAITS` later: until then they may go back.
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
  begun: Begun,
  now: number,
): void {
  const { ledger, altered, owed, tell } = floor;
  const { key, stood } = begun;
  const room = roomAt(key);
  if (was !== null && isStray(roomAt(was.pose.room), room)) return;
  const last = owed.get(account);
  if (last !== undefined && isStray(roomAt(last.back.pose.room), room)) {
    forgiven(floor, account);
    return;
  }
  settled(floor, account, now);
  if (room.n === 1 || was === null) return;
  const spot = { ...room, ...pick(stood, 'u', 'v') };
  const isThere = stood.room === key;
  const { sold } = altered();
  const slants = boughtFirst(doored.slants, turnsIn({ sold }));
  const home = isThere ? roomKey(standsOn(slants, spot)) : key;
  const isHome = sold.get(home)?.owner === account;
  const lately = isHome ? 0 : ledger.taxesPaid(account, now);
  const levy: Levy = { on: 'teleportation', lately };
  if (ledger.pocketOf(account).balance < taxOf(levy)) return;
  const due = {
    levy,
    climbs: !isHome,
    epochMs: now + 1000 * TAX_WAITS,
    back: was,
  };
  owed.set(account, due);
  tell(account, { news: 'owed', owed: toldOf(due, now) });
}

/** Has a player who has turned up somewhere be back where they were, and owe nothing for it. */
export const goingBack =
  (floor: Floor): Ready =>
  ({ account }) => {
    const due = floor.owed.get(account);
    if (due === undefined) return 'nothing-there';
    forgiven(floor, account);
    floor.carry(account, due.back.pose);
    return null;
  };
