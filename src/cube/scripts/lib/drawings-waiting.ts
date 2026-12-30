import type { Entry, Hung } from '@/cube/shared/backend-protocol';
<<<<<<< HEAD
=======
import { isPinnedThere } from '@/cube/entities/ledger';
import type { Creature } from '@/cube/features/creatures';
>>>>>>> origin/creatures

/**
 * The drawings of a ledger's `entries` that nothing climbs out of and nobody has
 * hidden, the oldest first: those `waiting` for a creature, and the `unlicensed`
 * ones, whose player was never asked for the licence a creature takes.
 */
export function waitingIn(
  entries: readonly Entry[],
): Record<'waiting' | 'unlicensed', Hung[]> {
  const idle = entries
    .filter(
      (entry): entry is Hung =>
        entry.about === 'drawing' &&
        entry.creature === undefined &&
        entry.fate === undefined,
    )
    .toSorted((a, b) => a.receipt.at - b.receipt.at);
  return {
    waiting: idle.filter(({ licence }) => licence !== undefined),
    unlicensed: idle.filter(({ licence }) => licence === undefined),
  };
}
