import { z } from 'zod';

import {
  CUBON_PATH,
  entriesSchema,
  type Entry,
  LEDGER_PATH,
} from '@/cube/shared/backend-protocol';

import { type Granting, signedGrant } from '@/cube-backend/shared/cubon-seals';

import { playerNamed } from './player-named';
import { sent } from './signed-request';

import { told } from '@/cube/scripts/lib/told';

/** The most cubons one run gives. */
const MOST = 20;

/** What is asked for, as text from outside: `to` is a player by public ID or by the name they are shown by, and `run` what no other asking has. */
const askedForSchema = z.object({
  to: z.string().trim().min(1),
  count: z.coerce.number().int().min(1).max(MOST),
  run: z.string().min(1),
});

type AskedFor = z.input<typeof askedForSchema>;

/**
 * What to sign for what is `asked`, of the players `entries` have. The cubons
 * are named after the run, so the same run done again asks for the same ones,
 * which the server refuses.
 */
export function grantingFor(
  entries: readonly Entry[],
  asked: AskedFor,
): Granting {
  const { to, count, run } = askedForSchema.parse(asked);
  return {
    to: playerNamed(entries, to),
    cubons: Array.from({ length: count }, (_, nth) => `${run}-${String(nth)}`),
  };
}

/** Has the server at `backend` grant what is `asked`, signed at `now` under its `secret`, and answers with what it granted; throws of anything short of all of it. */
export async function granted(
  backend: string,
  secret: string,
  asked: AskedFor,
  now: Date,
): Promise<Granting> {
  const entries = entriesSchema.parse(await told(backend, LEDGER_PATH));
  const granting = grantingFor(entries, asked);
  await sent(backend, CUBON_PATH, await signedGrant(secret, granting, now));
  return granting;
}
