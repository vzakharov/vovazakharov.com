import { FIRST_SHARED_FLOOR } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';

import type { Rooms } from '@/cube-backend/entities/presence';

import type { WithLedger } from './players';

/**
 * The bodies of players who are away, each standing where it was last seen
 * under an id that names nobody.
 */
export type Figures = {
  /** Has `account`, who has no page open, stand where they left: nowhere, where players do not meet, or with a death waiting. */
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
        roomAt(place.pose.room).n < FIRST_SHARED_FLOOR ||
        ledger.deathOf(account) !== null
      ) {
        drop(account);
        return;
      }
      const id = ids.get(account) ?? crypto.randomUUID();
      ids.set(account, id);
      rooms.stand(id, place.pose);
    },
    drop,
    idOf: (account) => ids.get(account) ?? null,
  };
}
