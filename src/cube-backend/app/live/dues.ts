import { type Owed, TAX_WAITS } from '@/cube/shared/backend-protocol';

import type { Place } from '@/cube-backend/entities/ledger';

import { type Due, type Floor, levied, type Tax, taxedBy } from './floor';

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
export function owes(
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

/** Has `account` owe nothing, and be told so. */
export function forgiven({ owed, tell }: Floor, account: string): void {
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

/** Has everybody pay whose tax has fallen due by `now`; answers with when the next one does, null for never. */
export function settledBy(floor: Floor, now: number): number | null {
  let next: number | null = null;
  for (const [account, { epochMs }] of floor.owed) {
    if (epochMs <= now) settled(floor, account, now);
    else next = Math.min(next ?? epochMs, epochMs);
  }
  return next;
}
