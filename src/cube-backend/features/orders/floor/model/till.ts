import { pick } from '@/kernel/shared/lib/collections';

import {
  type Denial,
  type Receipt,
  SCORE_PRICE,
  type Taxed,
} from '@/cube/shared/backend-protocol';
import {
  type Levy,
  priceOf,
  type Purchase,
  taxOf,
} from '@/cube/entities/world';

import type { Floor, Orderer } from './floor';

/** All that is ever charged for: a purchase, a tax, and a score kept on an arcade machine. */
type Charge = Purchase | Levy | 'score';

function costOf(charge: Charge): number {
  if (charge === 'score') return SCORE_PRICE;
  return 'on' in charge ? taxOf(charge) : priceOf(...charge);
}

/**
 * Takes from `account` what `charge` costs, or says that they are short of it
 * and takes none. No caller says the sum: what is neither a tax nor a score is
 * a `Payable`, and dearer the higher the floor.
 */
export function charged(
  { ledger, write }: Floor,
  account: string,
  charge: Charge,
): Denial | null {
  const cubles = costOf(charge);
  const pocket = ledger.pocketOf(account);
  if (pocket.balance < cubles) return 'short';
  write({ ...pocket, balance: pocket.balance - cubles });
  return null;
}

/**
 * Has `orderer` pay for a change of the world, and answers with the receipt for
 * its entry; or says why they cannot, and takes nothing.
 */
export function bought(
  floor: Floor,
  { account, epochMs }: Orderer,
  purchase: Purchase,
): Receipt | Denial {
  const denied = charged(floor, account, purchase);
  return denied ?? { by: account, paid: priceOf(...purchase), at: epochMs };
}

/** What a page is told of `levy`. */
export const taxedBy = (levy: Levy): Taxed => ({
  ...pick(levy, 'on'),
  price: taxOf(levy),
});

/**
 * Has `account` pay a tax, and be told so; one who is short of it pays none of
 * it, and nothing is held up. The answer is whether it was paid.
 */
export function levied(floor: Floor, account: string, levy: Levy): boolean {
  if (charged(floor, account, levy) !== null) return false;
  floor.tell(account, { news: 'taxed', ...taxedBy(levy) });
  return true;
}
