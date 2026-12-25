import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import { roomKey } from '@/cube/entities/world';

import type { WithDb } from '@/cube-backend/shared/sql';
import type { Rooms } from '@/cube-backend/entities/presence';
import type { Reach } from '@/cube-backend/features/beings/index.no-browser';

import type { Figures } from './figures';
import type { Floor } from './orders';
import type { WithPlayers } from './players';

type Reached = WithDb &
  WithPlayers & {
    bodies: Rooms;
    figures: Figures;
    /** The floor, which is made of the beings, so there only once they are. */
    floor: () => Floor;
  };

/** What the beings see of the world, and may do in it, `kill` among it. */
export function reachIn(
  { db, after, bodies, players, figures, floor }: Reached,
  kill: Reach['kill'],
): Reach {
  return {
    db,
    kill,
    show: (presence) => {
      after(() => {
        bodies.show(presence);
      });
    },
    seen: (room) => bodies.seen(room),
    watched: (room) => bodies.watched(room),
    bodyOf: (account) =>
      players.get(account)?.mover?.id ?? figures.idOf(account),
    isOwn: (account, room) =>
      floor().altered().sold.get(room)?.owner === account,
    burnsUntil: (account) => {
      const struck = floor().struck.get(account)?.epochMs;
      return struck === undefined ? 0 : struck + 1000 * MATCH_BURNS_FOR;
    },
    owes: (account, sins) => {
      floor().tell(account, { news: 'sins', sins });
    },
    settle: (room, beat) => {
      const entry = { about: 'mannequin' as const, room: roomKey(room), beat };
      floor().write(entry, null);
    },
  };
}
