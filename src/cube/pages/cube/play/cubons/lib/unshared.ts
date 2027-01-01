import type { Held } from '@/cube/entities/ledger';

/** Those of a player's `cubons` that are theirs to redeem. */
export const unshared = (cubons: Held['cubons']): Held['cubons'] =>
  cubons.filter(({ isShared = false }) => !isShared);
