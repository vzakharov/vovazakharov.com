import type { WithDb } from '@/cube-backend/shared/sql';
import { newPushKey, type PushKey } from '@/cube-backend/shared/web-push';

import { ledgerIn } from './ledger';

/** The key this world's pushes are signed by, made the first time it is asked for. */
export async function pushKeyIn({ db }: WithDb): Promise<PushKey> {
  const ledger = ledgerIn(db);
  const held = ledger.pushKey();
  if (held !== null) return held;
  const made = await newPushKey();
  ledger.keepPushKey(made);
  return made;
}
