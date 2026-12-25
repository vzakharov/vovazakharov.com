import type { Priced } from '@/cube/shared/backend-protocol';

/**
 * The tax `owed` that a press costing `price` takes as well, of a player who
 * holds `balance`; null for none. Whatever else a player does where they have
 * turned up ends the tax's wait, and the world takes the price first, then
 * forgives the tax whoever has too little left for it.
 */
export const taxToo = (
  owed: Priced | null,
  balance: number | null,
  price: number,
): number | null =>
  owed !== null && balance !== null && balance >= price + owed.price
    ? owed.price
    : null;
