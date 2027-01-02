import { z } from 'zod';

import {
  bytes32Schema,
  FATES,
  NOBODYS_ID,
  PIN_LICENCE,
  receiptSchema,
  roomKeySchema,
  strokesSchema,
} from '@/cube/shared/backend-protocol';

import { tellingOf } from '@/cube-backend/shared/crypto';

const inRoomSchema = z.strictObject({ room: roomKeySchema });

/**
 * The restroom a drawing hangs in and its entry's `seq` as whoever signs has
 * read it. The ledger numbers every change anew, so one signed tending is good
 * for one drawing, as it then was, once.
 */
const asItWasSchema = inRoomSchema.extend({ seq: z.number().int().positive() });

/**
 * A drawing another world has: its `strokes`, whoever pinned it there and when,
 * and the licence they agreed to, without which nobody else may hang it
 * anywhere.
 */
const broughtSchema = z.strictObject({
  ...receiptSchema.pick({ by: true, at: true }).shape,
  licence: z.literal(PIN_LICENCE),
  strokes: strokesSchema,
});

export type Brought = z.infer<typeof broughtSchema>;

/**
 * One thing to do to a drawing: give it a fate, or show other strokes in place
 * of its player's, null taking either back; have its receipt say it is `by` a
 * player, `NOBODYS_ID` taking that back; or hang one `brought` from another
 * world in a restroom that has none.
 */
export const tendingSchema = z.union([
  asItWasSchema.extend({ fate: z.enum(FATES).nullable() }),
  asItWasSchema.extend({ strokes: strokesSchema.nullable() }),
  asItWasSchema.extend({ by: bytes32Schema }),
  inRoomSchema.extend({
    brought: broughtSchema.refine(({ by }) => by !== NOBODYS_ID, {
      message: 'Nobody’s drawing hangs only where a creature climbs out of it',
    }),
  }),
]);

export type Tending = z.infer<typeof tendingSchema>;

/**
 * Why a drawing was left as it is: it was `changed` since, or is gone; its
 * strokes are the code's, as it is `living`; nothing climbs out of it, so it is
 * its player's or nowhere, and `unmade`; it is `signed` by another player; the
 * restroom is `taken`, or is `no-restroom`; or it hangs in that world already,
 * and would `twice`.
 */
export const TEND_REFUSALS = [
  'changed',
  'living',
  'unmade',
  'signed',
  'taken',
  'no-restroom',
  'twice',
] as const;

export type TendRefusal = (typeof TEND_REFUSALS)[number];

/** A `Tending` as it is signed for the server that is to do it, and as that reads it. */
export const { sign: signedTending, read: tendingIn } = tellingOf(
  'tending',
  tendingSchema,
);
