import { FIRST_SHARED_FLOOR, shownId } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';

import type { WithLedger } from '@/cube-backend/entities/ledger';
import type { Rooms } from '@/cube-backend/entities/presence';

/**
 * The bodies of players who are away, each standing where it was last seen in
 * its player's badge, under a presence id of its own.
 */
export type Figures = {
  /** Has `account`, who walks on no page, stand where they left, unless players do not meet there, a death waits for them or the train they left on has gone. */
  stand: (account: string) => void;
  /** Takes the figure of `account` away, if there is one. */
  drop: (account: string) => void;
  /** The presence id of the figure of `account`, null where none stands. */
  idOf: (account: string) => string | null;
};

export function figuresIn(rooms: Rooms, { ledger }: WithLedger): Figures {
  const ids = new Map<string, string>();

  const drop = (account: string): void => {
    const id = ids.get(account);
    if (id === undefined) return;
    ids.delete(account);
    rooms.unstand(id);
  };

  return {
    stand: (account) => {
      const place = ledger.placeOf(account);
      if (
        place === null ||
        place.ashore ||
        place.pose.aboard !== undefined ||
        roomAt(place.pose.room).n < FIRST_SHARED_FLOOR ||
        ledger.deathOf(account) !== null
      ) {
        drop(account);
        return;
      }
      const id = ids.get(account) ?? crypto.randomUUID();
      ids.set(account, id);
      rooms.stand(id, place.pose, shownId(account));
    },
    drop,
    idOf: (account) => ids.get(account) ?? null,
  };
}
