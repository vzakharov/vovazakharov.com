import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import { turnsIn } from '@/cube/entities/world';

import type { WithDb } from '@/cube-backend/shared/sql';
import type { Rooms } from '@/cube-backend/entities/presence';
import type { WithSettle } from '@/cube-backend/features/beings';
import type { Reach } from '@/cube-backend/features/beings/index.no-browser';
import type { Floor } from '@/cube-backend/features/orders';

import type { Figures } from './figures';
import type { WithPlayers } from './players';

type Reached = WithDb &
  WithPlayers &
  WithSettle & {
    bodies: Rooms;
    figures: Figures;
    /** The floor, which is made of the beings, so there only once they are. */
    floor: () => Floor;
  };

/** What the beings see of the world, and may do in it, `kill` among it. */
export function reachIn(
  { db, after, bodies, players, figures, settle, floor }: Reached,
  kill: Reach['kill'],
): Reach {
  return {
    db,
    kill,
    settle,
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
    turnOf: (room) => turnsIn(floor().altered())(room),
    burnsUntil: (account) => {
      const struck = floor().struck.get(account)?.epochMs;
      return struck === undefined ? 0 : struck + 1000 * MATCH_BURNS_FOR;
    },
    owes: (account, sins) => {
      floor().tell(account, { news: 'sins', sins });
    },
  };
}
