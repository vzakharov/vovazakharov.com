import { type Cell, type Laid, stepped, STEPS } from '@/cube/entities/world';

import type { Known } from '../../chart';
import type { StandsAt } from './shown';

/**
 * The restrooms whose doors `known` has opened. One only walked past stays off
 * the map: what is on its door is there to be noticed.
 */
export function restroomsOn(
  known: Known,
  standsAt: StandsAt,
  isRestroom: Laid['isRestroom'],
): Cell[] {
  const [east, south] = STEPS;
  const found: Cell[] = [];
  for (const key of known.opened) {
    const door = known.sides.get(key);
    if (door === undefined) continue;
    const stands = standsAt(door);
    // Asking has it laid. The rest wait their turn.
    if (stands === undefined) break;
    if (stands !== 'door') continue;
    const { n, x, y, isEast } = door;
    const near = { n, x, y };
    const far = stepped(near, isEast ? east : south);
    found.push(...[near, far].filter((room) => isRestroom(room)));
  }
  return found;
}
