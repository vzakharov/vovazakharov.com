import type { Claim, Shared } from '@/cube/shared/backend-protocol';

import { isKeyed, keyed } from '@/cube-backend/shared/crypto';

const partsOf = ({ giver, id, passed }: Shared) =>
  ['cubon', giver, id, String(passed)] as const;

/**
 * What the claims on cubons are made with, and told from made-up ones by. A
 * seal is of the cubon, of how many times it has been passed on, so it is good
 * no more once somebody has taken it, even if it comes back, and of its giver,
 * so that nobody else who has seen a link passes for the one who made it.
 */
export const sealsUnder = (secret: string) => ({
  sealOf: async (shared: Shared): Promise<string> =>
    keyed(secret, ...partsOf(shared)),

  isSealed: async ({ seal, ...shared }: Claim): Promise<boolean> =>
    isKeyed(seal, secret, ...partsOf(shared)),
});

export type Seals = ReturnType<typeof sealsUnder>;
