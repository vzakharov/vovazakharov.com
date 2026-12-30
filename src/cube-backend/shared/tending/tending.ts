import { z } from 'zod';

import { FATES, ROOM_KEY, STROKES } from '@/cube/shared/backend-protocol';

import { claimsIn, signed } from '@/cube-backend/shared/crypto';

/** How long what was signed may still be said, in ms. */
const SAID_WITHIN = 5 * 60 * 1000;

/**
 * The restroom a drawing hangs in and its entry's `seq` as whoever signs has
 * read it. The ledger numbers every change anew, so one signed tending is good
 * for one drawing, as it then was, once.
 */
const AS_IT_WAS = z.strictObject({
  room: ROOM_KEY,
  seq: z.number().int().positive(),
});

/**
 * One thing to do to a drawing: give it a fate, or show other strokes in place
 * of its player's. Null takes either back.
 */
export const TENDING = z.union([
  AS_IT_WAS.extend({ fate: z.enum(FATES).nullable() }),
  AS_IT_WAS.extend({ strokes: STROKES.nullable() }),
]);

export type Tending = z.infer<typeof TENDING>;

/** `tending`, signed at `now` under the secret of the server that is to do it. */
export const signedTending = async (
  secret: string,
  tending: Tending,
  now: Date,
): Promise<string> =>
  signed(secret, 'tending', tending, new Date(now.getTime() + SAID_WITHIN));

/**
 * What `token` says to do, null where it is too late by `now` or was not signed
 * under `secret`. Throws of one that was, and says nothing a drawing can have
 * done to it: whoever signed it hears why.
 */
export async function tendingIn(
  secret: string,
  token: string,
  now: Date,
): Promise<Tending | null> {
  const claims = await claimsIn(secret, 'tending', token, now);
  return claims === null ? null : TENDING.parse(claims);
}
