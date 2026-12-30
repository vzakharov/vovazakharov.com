import {
  type Ledger,
  type News,
  overlaid,
  pocketOwnerOf,
  thingOf,
} from '@/cube/shared/backend-protocol';
import {
  type Altered,
  alteredBy,
  type WithAltered,
} from '@/cube/entities/ledger';
import { roomKey } from '@/cube/entities/world';

import type { WithAfter } from '@/cube-backend/shared/sql';
import type { WithLedger, WithWrite } from '@/cube-backend/entities/ledger';
import type { WithSettle } from '@/cube-backend/features/beings';

/** Tells every page of `account`'s, or everybody's where that is null. */
export type Tell = (account: string | null, news: News) => void;

/** The world as the ledger has it, and the one way to write more of it. */
type Chronicle = WithAltered & WithSettle & WithWrite;

export function chronicleIn({
  ledger,
  after,
  tell,
}: WithLedger & WithAfter & { tell: Tell }): Chronicle {
  /** Every entry but players' pockets. */
  let lasting: Ledger = overlaid(new Map(), ledger.toldTo(null, 0));
  let altered: Altered = alteredBy(lasting);
  const write: Chronicle['write'] = (writing) => {
    const entry = ledger.write(writing);
    const news: News = { news: 'entries', entries: [entry] };
    after(() => {
      const owner = pocketOwnerOf(entry);
      if (owner === null) {
        lasting = overlaid(lasting, [entry]);
        altered = alteredBy(lasting);
      }
      tell(owner, news);
    });
  };
  return {
    altered: () => altered,
    write,
    settle: (room, beat) => {
      const back = { about: 'mannequin', room: roomKey(room), beat } as const;
      // Its receipt outlives its being out.
      const lit = lasting.get(thingOf(back));
      write(lit?.about === 'mannequin' ? { ...lit, beat } : back);
    },
  };
}
