import type { Gift } from '@/cube/shared/backend-protocol';

import type { OpenLedger } from './ledger';

/** What a day's gift has a player told: itself, where one was given, and when more may come. */
type Gifted = { gift?: Gift; giftsFrom?: number };

/** Gives `account` its cubles for showing up at `at`, and answers with what it says of them. */
export function gifted(
  { ledger, write }: OpenLedger,
  account: string,
  at: number,
): Gifted {
  const { gift, from } = ledger.giftFor(account, at);
  if (gift !== null) {
    const pocket = ledger.pocketOf(account);
    write({ ...pocket, balance: pocket.balance + gift.cubles });
  }
  return {
    ...(gift !== null && { gift }),
    ...(from !== null && { giftsFrom: from }),
  };
}
