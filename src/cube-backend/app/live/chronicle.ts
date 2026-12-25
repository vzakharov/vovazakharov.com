import {
  type Ledger,
  type News,
  overlaid,
  pocketOwnerOf,
  type Writing,
} from '@/cube/shared/backend-protocol';
import {
  type Altered,
  alteredBy,
  type WithAltered,
} from '@/cube/entities/world';

import type { WithAfter } from './commits';
import type { WithLedger } from './players';

/** Where word of what is written goes: to one player's pages, or to everybody's. */
type Telling = {
  tellPlayer: (account: string, news: News) => void;
  tellAll: (news: News) => void;
};

/** The world as the ledger has it, and the one way to write more of it. */
export type Chronicle = WithAltered & {
  /**
   * Writes an entry that is `account`'s doing, null for nobody's, and has
   * whoever it concerns told of it, whose doing it is aside, once it has held.
   */
  write: (writing: Writing, account: string | null) => void;
};

export function chronicleIn({
  ledger,
  after,
  tellPlayer,
  tellAll,
}: WithLedger & WithAfter & Telling): Chronicle {
  /** Every entry but players' pockets. */
  let lasting: Ledger = overlaid(new Map(), ledger.toldTo(null, 0));
  let altered: Altered = alteredBy(lasting);
  return {
    altered: () => altered,
    write: (writing, account) => {
      const entry = ledger.write(writing, account);
      const news: News = { news: 'entries', entries: [entry] };
      after(() => {
        const owner = pocketOwnerOf(entry);
        if (owner !== null) {
          tellPlayer(owner, news);
          return;
        }
        lasting = overlaid(lasting, [entry]);
        altered = alteredBy(lasting);
        tellAll(news);
      });
    },
  };
}
