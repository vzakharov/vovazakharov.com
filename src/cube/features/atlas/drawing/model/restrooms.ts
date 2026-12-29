import { type Cell, type Laid, stepped, STEPS } from '@/cube/entities/world';

import type { Known } from '../../chart';
import { openedAs, type StandsAt } from './shown';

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
  return [...openedAs(known, 'door', standsAt)].flatMap(
    ({ n, x, y, isEast }) => {
      const near = { n, x, y };
      const far = stepped(near, isEast ? east : south);
      return [near, far].filter((room) => isRestroom(room));
    },
  );
}
