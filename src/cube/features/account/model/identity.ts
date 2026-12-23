import { z } from 'zod';

import { BYTES_32 } from '@/cube/shared/backend-protocol';

/**
 * Who a player is: the public ID the Worker made them, nothing of Google's,
 * and the session that proves it.
 */
export const IDENTITY = z.object({ id: BYTES_32, session: z.string() });

export type Identity = z.infer<typeof IDENTITY>;
