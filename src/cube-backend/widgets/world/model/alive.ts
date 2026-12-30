import { isPinnedThere, type PinnedThere } from '@/cube/entities/ledger';

import type { OpenLedger } from '@/cube-backend/entities/ledger';

/**
 * Writes off what is still `reserved` for each drawing one of `creatures`
 * climbs out of: its player has what they paid for. Runs inside one
 * transaction, as the world wakes, since a creature arrives with the code it
 * wakes with.
 */
export function comesAlive(
  { ledger, write }: OpenLedger,
  creatures: readonly PinnedThere[],
): void {
  for (const creature of creatures) {
    const hung = ledger.pinnedIn(creature.restroom);
    if (hung === null || hung.reserved === 0) continue;
    if (isPinnedThere(creature, hung)) write({ ...hung, reserved: 0 });
  }
}
