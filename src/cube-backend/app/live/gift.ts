import type { Floor } from './orders';

/** What a day's gift has a player told: the cubles, where any were given, and when more may come. */
type Gifted = { gift?: number; giftsFrom?: number };

/** Gives `account` its cubles for showing up at `at`, and answers with what it says of them. */
export function gifted(
  { ledger, write }: Floor,
  account: string,
  at: number,
): Gifted {
  const { cubles, from } = ledger.giftFor(account, at);
  if (cubles > 0) {
    const pocket = ledger.pocketOf(account);
    write({ ...pocket, balance: pocket.balance + cubles });
  }
  return {
    ...(cubles > 0 && { gift: cubles }),
    ...(from !== null && { giftsFrom: from }),
  };
}
