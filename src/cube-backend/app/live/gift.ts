import type { Gift } from '@/cube/shared/backend-protocol';

import { credited, type Floor } from './floor';

/** What a day's gift has a player told: itself, where one was given, and when more may come. */
type Gifted = { gift?: Gift; giftsFrom?: number };

/** Gives `account` its cubles for showing up at `at`, and answers with what it says of them. */
export function gifted(floor: Floor, account: string, at: number): Gifted {
  const { gift, from } = floor.ledger.giftFor(account, at);
  if (gift !== null) credited(floor, account, gift.cubles);
  return {
    ...(gift !== null && { gift }),
    ...(from !== null && { giftsFrom: from }),
  };
}
