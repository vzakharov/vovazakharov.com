import { z } from 'zod';

import {
  FATES,
  roomKeySchema,
  strokesSchema,
} from '@/cube/shared/backend-protocol';

import { tellingOf } from '@/cube-backend/shared/crypto';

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
 * One thing to do to a drawing: give it a fate, or show other strokes in place
 * of its player's. Null takes either back.
 */
export const tendingSchema = z.union([
  asItWasSchema.extend({ fate: z.enum(FATES).nullable() }),
  asItWasSchema.extend({ strokes: strokesSchema.nullable() }),
]);

export type Tending = z.infer<typeof tendingSchema>;

/** A `Tending` as it is signed for the server that is to do it, and as that reads it. */
export const { sign: signedTending, read: tendingIn } = tellingOf(
  'tending',
  tendingSchema,
);
