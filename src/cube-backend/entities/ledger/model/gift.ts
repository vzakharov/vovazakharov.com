import type { Gift } from '@/cube/shared/backend-protocol';

<<<<<<< HEAD:src/cube-backend/entities/ledger/model/gift.ts
import type { OpenLedger } from './ledger';
=======
import { credited, type Floor } from './floor';
>>>>>>> origin/main:src/cube-backend/app/live/gift.ts

/** What a day's gift has a player told: itself, where one was given, and when more may come. */
type Gifted = { gift?: Gift; giftsFrom?: number };

/** Gives `account` its cubles for showing up at `at`, and answers with what it says of them. */
<<<<<<< HEAD:src/cube-backend/entities/ledger/model/gift.ts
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
=======
export function gifted(floor: Floor, account: string, at: number): Gifted {
  const { gift, from } = floor.ledger.giftFor(account, at);
  if (gift !== null) credited(floor, account, gift.cubles);
>>>>>>> origin/main:src/cube-backend/app/live/gift.ts
  return {
    ...(gift !== null && { gift }),
    ...(from !== null && { giftsFrom: from }),
  };
}
