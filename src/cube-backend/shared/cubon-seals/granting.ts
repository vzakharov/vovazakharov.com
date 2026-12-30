import { z } from 'zod';

import { bytes32Schema, cubonIdSchema } from '@/cube/shared/backend-protocol';

import { tellingOf } from '@/cube-backend/shared/crypto';

/** Cubons for the player of public ID `to`. An ID is granted once ever, so the same granting said again gives nothing. */
export const grantingSchema = z.strictObject({
  to: bytes32Schema,
  cubons: z.array(cubonIdSchema).min(1).max(100),
});

export type Granting = z.infer<typeof grantingSchema>;

/** Why nothing was granted: a player who has never signed in, or a cubon granted before. */
export const GRANT_REFUSALS = ['stranger', 'twice'] as const;

export type GrantRefusal = (typeof GRANT_REFUSALS)[number];

/** A `Granting` as it is signed for the server that is to do it, and as that reads it. */
export const { sign: signedGrant, read: grantIn } = tellingOf(
  'granting',
  grantingSchema,
);
