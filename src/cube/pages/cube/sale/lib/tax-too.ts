import type { Priced } from '@/cube/shared/backend-protocol';
import { isTaxWaived } from '@/cube/entities/world';

/**
 * The tax `owed` that a press costing `price` takes as well, of a player who
 * holds `balance`; null for none. Anything but going back that the world lets a
 * player do where they have turned up ends the tax's wait: it takes the price
 * first, then the tax, which it forgives whoever is left short of it, and
 * whoever has paid so much that it `isTaxWaived`.
 */
export const taxToo = (
  owed: Priced | null,
  balance: number | null,
  price: number,
): number | null =>
  owed !== null &&
  balance !== null &&
  balance >= price + owed.price &&
  !isTaxWaived(price)
    ? owed.price
    : null;
