import type { Claim, Shared } from '@/cube/shared/backend-protocol';

import { isKeyed, keyed } from '@/cube-backend/shared/crypto';

const partsOf = ({ giver, id, passed }: Shared) =>
  ['cubon', giver, id, String(passed)] as const;

/**
 * What the claims on cubons are made with, and told from made-up ones by. With
 * the count of times a cubon has been passed on in its seal, a claim is dead
 * once somebody has taken it, even if it comes back; with the giver in it,
 * nobody else who has seen a link passes for whoever made it.
 */
export const sealsUnder = (secret: string) => ({
  sealOf: async (shared: Shared): Promise<string> =>
    keyed(secret, ...partsOf(shared)),

  isSealed: async ({ seal, ...shared }: Claim): Promise<boolean> =>
    isKeyed(seal, secret, ...partsOf(shared)),
});

export type Seals = ReturnType<typeof sealsUnder>;
