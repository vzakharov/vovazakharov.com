import { z } from 'zod';

<<<<<<< HEAD
import {
  FATES,
  roomKeySchema,
  strokesSchema,
=======
import { pick } from '@/kernel/shared/lib/collections';

import {
  FATES,
  HUNG_DRAWING,
  ROOM_KEY,
  STROKES,
>>>>>>> origin/main
} from '@/cube/shared/backend-protocol';

import { claimsIn, signed } from '@/cube-backend/shared/crypto';

/** How long what was signed may still be said, in ms. */
const SAID_WITHIN = 5 * 60 * 1000;

/**
 * The restroom a drawing hangs in and its entry's `seq` as whoever signs has
 * read it. The ledger numbers every change anew, so one signed tending is good
 * for one drawing, as it then was, once.
 */
const asItWasSchema = z.strictObject({
  room: roomKeySchema,
  seq: z.number().int().positive(),
});

<<<<<<< HEAD
/** One thing to do to a drawing: give it a fate, or show other strokes in place of its player's. Null takes either back. */
export const tendingSchema = z.union([
  asItWasSchema.extend({ fate: z.enum(FATES).nullable() }),
  asItWasSchema.extend({ strokes: strokesSchema.nullable() }),
=======
/**
 * A drawing that hangs in another world, `from` that world's name, for a copy of
 * it to hang: when it was pinned there, and all but whose it is.
 */
const ADOPTED = z.strictObject({
  from: HUNG_DRAWING.shape.from.unwrap(),
  pinnedAt: HUNG_DRAWING.shape.receipt.shape.at,
  ...pick(HUNG_DRAWING.shape, 'redrawn'),
  strokes: STROKES,
});

export type Adopted = z.infer<typeof ADOPTED>;

/**
 * One thing to do to a drawing: give it a fate, or show other strokes in place
 * of its player's; or, in a preview, hang a copy of another world's in a
 * restroom with none, `seq` null, or with an earlier copy. Null takes any of
 * them back.
 */
export const TENDING = z.union([
  AS_IT_WAS.extend({ fate: z.enum(FATES).nullable() }),
  AS_IT_WAS.extend({ strokes: STROKES.nullable() }),
  AS_IT_WAS.extend({
    seq: AS_IT_WAS.shape.seq.nullable(),
    adopted: ADOPTED.nullable(),
  }),
>>>>>>> origin/main
]);

export type Tending = z.infer<typeof tendingSchema>;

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
  return claims === null ? null : tendingSchema.parse(claims);
}
