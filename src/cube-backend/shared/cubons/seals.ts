import type { Claim, Cubon } from '@/cube/shared/backend-protocol';

import { isKeyed, keyed } from '@/cube-backend/shared/crypto';

const LABEL = 'cubon';

/**
 * What the claims on cubons are made with, and told from made-up ones by. A
 * seal is of the cubon and of how many times it has been passed on, so it is
 * good no more once somebody has taken it, even if it comes back.
 */
export const sealsUnder = (secret: string) => ({
  sealOf: async ({ id, passed }: Cubon): Promise<string> =>
    keyed(secret, LABEL, id, String(passed)),

  isSealed: async ({ id, passed, seal }: Claim): Promise<boolean> =>
    isKeyed(seal, secret, LABEL, id, String(passed)),
});

export type Seals = ReturnType<typeof sealsUnder>;
