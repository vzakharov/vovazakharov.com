import { errorFields } from '@/backend/shared/log';

import type { Commits, WithDb } from '@/cube-backend/shared/sql';
import { newPushKey, type PushKey } from '@/cube-backend/shared/web-push';
import { ledgerIn } from '@/cube-backend/entities/ledger';
import { type Floor, lost } from '@/cube-backend/features/orders';

import type { WorldParts } from './parts';

/** The key this world's pushes are signed by, made the first time it is asked for. */
export async function pushKeyIn({ db }: WithDb): Promise<PushKey> {
  const ledger = ledgerIn(db);
  const held = ledger.pushKey();
  if (held !== null) return held;
  const made = await newPushKey();
  ledger.keepPushKey(made);
  return made;
}

/** Sends the pushes of a `floor` once what they are about has held, and has it lose each address no browser answers to. One that fails is sent again at the next showing. */
export const pushesBy =
  (
    { push, clock, log }: WorldParts,
    { commit, after }: Commits,
    floor: () => Floor,
  ): Floor['push'] =>
  ({ endpoints, endsAt }) => {
    const sent = async (endpoint: string): Promise<void> => {
      const seconds = Math.max(1, Math.floor((endsAt - clock()) / 1000));
      if ((await push(endpoint, seconds)) === 'sent') return;
      commit(() => {
        lost(floor(), endpoint, clock());
      });
    };
    after(() => {
      for (const endpoint of endpoints)
        sent(endpoint).catch((error: unknown) => {
          log.error('push-failed', errorFields(error));
        });
    });
  };
