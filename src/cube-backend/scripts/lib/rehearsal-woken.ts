import { z } from 'zod';

import { creatureNameSchema } from '@/cube/shared/backend-protocol';

/** Where the rehearsal's Worker is told whose a creature is. */
export const WOKEN_PATH = '/rehearsal/woken';

/**
 * A creature to be taken for one that has just come alive out of a drawing of
 * `account`'s, which no player of a rehearsal drew any of: each has a drawing
 * that hangs there as nobody's.
 */
export const rehearsedWokenSchema = z.object({
  creature: creatureNameSchema,
  account: z.string(),
  /** Whether they have been sent a push about it, which their browser has shown. */
  isPushed: z.boolean(),
});

export type RehearsedWoken = z.infer<typeof rehearsedWokenSchema>;
