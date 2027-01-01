import { z } from 'zod';

import {
  FATES,
<<<<<<< HEAD
  hungDrawingSchema,
=======
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  roomKeySchema,
  strokesSchema,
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

/**
<<<<<<< HEAD
 * A drawing that hangs in another world, `from` that world's name, for a copy of
 * it to hang: when it was pinned there, and all but whose it is.
 */
const adoptedSchema = z.strictObject({
  from: hungDrawingSchema.shape.from.unwrap(),
  pinnedAt: hungDrawingSchema.shape.receipt.shape.at,
  ...pick(hungDrawingSchema.shape, 'redrawn'),
  strokes: strokesSchema,
});

export type Adopted = z.infer<typeof adoptedSchema>;

/**
=======
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
 * One thing to do to a drawing: give it a fate, or show other strokes in place
 * of its player's. Null takes either back.
 */
export const tendingSchema = z.union([
  asItWasSchema.extend({ fate: z.enum(FATES).nullable() }),
  asItWasSchema.extend({ strokes: strokesSchema.nullable() }),
<<<<<<< HEAD
  asItWasSchema.extend({
    seq: asItWasSchema.shape.seq.nullable(),
    adopted: adoptedSchema.nullable(),
  }),
=======
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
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
