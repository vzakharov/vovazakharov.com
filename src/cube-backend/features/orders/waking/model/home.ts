import type { Altered } from '@/cube/entities/ledger';
import { restroomIn, type Room, roomAt } from '@/cube/entities/world';

import { rolled } from '../../floor';

/**
 * The restroom whose drawing the creature of `name` climbs out of; null while
 * there is none, for a drawing with any `fate`, and where the world has since
 * made something else of the restroom. A page shows a creature by `hungIn`,
 * which has to agree, or its player would be told of what they cannot see.
 */
export function restroomWhere(
  { drawings }: Altered,
  name: string,
): Room | null {
  for (const [key, { creature, fate }] of drawings) {
    if (creature !== name || fate !== undefined) continue;
    const room = roomAt(key);
    if (restroomIn(rolled, room) !== null) return room;
  }
  return null;
}
