import {
  type Ledger,
  type News,
  overlaid,
  thingOf,
  type Writing,
} from '@/cube/shared/backend-protocol';
import {
  type Altered,
  alteredBy,
  type Room,
  roomKey,
  type WithAltered,
} from '@/cube/entities/world';

import type { Commits } from './commits';
import type { WithLedger } from './players';

/** Tells every page of `account`'s, or of everybody's where that is null. */
export type Tell = (account: string | null, news: News) => void;

/** The world as the ledger has it, and the one way to write more of it. */
export type Chronicle = WithAltered & {
  /** Writes an entry of the ledger, and has whoever it concerns told of it. */
  write: (writing: Writing) => void;
};

/** The world as the ledger has it. */
export type Kept = {
  chronicle: Chronicle;
  /**
   * Has `room`'s mannequin be back for good, posed as in the act of `beat`, its
   * entry keeping the receipt of whoever lit it.
   */
  settle: (room: Room, beat: number) => void;
};

/** The world as `ledger` has it, `tell` hearing `after` it has held of whatever is written. */
export function keptIn(
  { ledger }: WithLedger,
  after: Commits['after'],
  tell: Tell,
): Kept {
  /** Every entry but players'. */
  let lasting: Ledger = overlaid(new Map(), ledger.toldTo(null, 0));
  let altered: Altered = alteredBy(lasting);
  const write: Chronicle['write'] = (writing) => {
    const entry = ledger.write(writing);
    const news: News = { news: 'entries', entries: [entry] };
    after(() => {
      if (entry.about === 'player') {
        tell(entry.player, news);
        return;
      }
      lasting = overlaid(lasting, [entry]);
      altered = alteredBy(lasting);
      tell(null, news);
    });
  };
  return {
    chronicle: { altered: () => altered, write },
    settle: (room, beat) => {
      const back = { about: 'mannequin', room: roomKey(room), beat } as const;
      const lit = lasting.get(thingOf(back));
      write(lit?.about === 'mannequin' ? { ...lit, beat } : back);
    },
  };
}
