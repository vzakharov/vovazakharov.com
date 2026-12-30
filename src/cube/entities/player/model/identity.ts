import { z } from 'zod';

import { bytes32Schema } from '@/cube/shared/backend-protocol';

/**
 * Who a player is: the public ID the Worker made them, nothing of Google's,
 * and the session that proves it.
 */
export const identitySchema = z.object({
  id: bytes32Schema,
  session: z.string(),
});

export type Identity = z.infer<typeof identitySchema>;

export const openerSchema = z.object({
  refresh: z.string(),
  mark: bytes32Schema,
});

/**
 * What opens the player's Drive anew: Google's refresh token, good for that
 * Drive while it holds the cube key that `mark` is of.
 */
export type Opener = z.infer<typeof openerSchema>;
