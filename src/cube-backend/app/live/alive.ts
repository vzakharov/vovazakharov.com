import { isPinnedThere } from '@/cube/entities/ledger';

import type { Floor } from './floor';

/**
 * Writes off what is still `reserved` for each drawing a creature climbs out
 * of: its player has what they paid for. Runs inside one transaction, as the
 * world wakes, since a creature arrives with the code it wakes with.
 */
export function comesAlive({ ledger, write, creatures }: Floor): void {
  for (const creature of creatures) {
    const hung = ledger.pinnedIn(creature.restroom);
    if (hung === null || hung.reserved === 0) continue;
    if (isPinnedThere(creature, hung)) write({ ...hung, reserved: 0 });
  }
}
