import type { Beings } from '@/cube-backend/features/beings';

import type { Floor } from './orders';

/**
 * Has nothing be left of `account` at `now`: every thing that stands as it does
 * by their doing is as it was before, and the beings they set alight go home.
 * Runs inside one transaction, after which the account is one the world never
 * heard of; copies published earlier keep what they say.
 */
export function forgets(
  { ledger, write, struck, owed }: Floor,
  beings: Beings,
  account: string,
  now: number,
): void {
  for (const thing of ledger.thingsOf(account)) {
    write({ about: 'undone', thing }, null);
  }
  beings.release(account, now);
  ledger.drop(account);
  struck.delete(account);
  owed.delete(account);
}
