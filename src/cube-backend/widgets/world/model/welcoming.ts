import type { WithCommit } from '@/cube-backend/shared/sql';
import { gifted } from '@/cube-backend/entities/ledger';
import {
  type Floor,
  owedBy,
  type Somebody,
  untold,
} from '@/cube-backend/features/orders';

import type { WithPushKey } from './parts';
import { type Guest, leftBy, type Peopled } from './players';

/** Somebody who has just signed in, and the session their page is to keep from now on. */
type Arrival = Somebody & WithPushKey & { session: string };

/** Tells `guest` all that is theirs alone to know, with today's gift where one is due. */
export function welcomes(
  guest: Guest,
  { account, session, epochMs, pushKey }: Arrival,
  floor: Floor,
  { commit, beings, players }: WithCommit & Peopled,
): void {
  const { ledger } = floor;
  guest.send({
    news: 'welcome',
    player: account,
    body: guest.id,
    session,
    pushKey,
    sins: beings.sins(account),
    taken: ledger.takenFrom(account),
    woken: untold(floor, { account, epochMs }),
    ...commit(() => gifted(floor, account, epochMs)),
    ...leftBy(account, { ledger, beings, players }),
  });
  const owed = owedBy(floor, account, epochMs);
  if (owed !== null) guest.send({ news: 'owed', owed });
}
