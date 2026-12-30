import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import type { InRoom, Passing } from '@/cube/entities/world';

import { thresholdOf } from '../../../roam';
import { placeUnder, PLANES, type Sill } from '../../surfaces';

/** How often it goes over a side that is open by the ceiling, and not by the floor. */
const BY_CEILING = 0.75;

const sills = rollWith(
  roll.over(
    roll.key({ night: roll.int, n: roll.int, x: roll.big, y: roll.big }),
    roll.over(roll.key(['east', 'south']), roll.uniform(0, 1)),
  ),
  (path) => pathHash('0')(`cube/creatures/sidelong/sill/${path}`),
);

/** The place on the ceiling over one on the floor. */
const over = ({ u, v }: InRoom): InRoom =>
  placeUnder(PLANES.ceiling, [u, CEILING_HEIGHT, v]);

/** Where it goes through a wall on a night, the same from either side of that. */
export function sillOf(passing: Passing, isInto: boolean, night: number): Sill {
  const { on, inside } = thresholdOf(passing, isInto);
  const { n, x, y, isEast, hasLeaf } = passing;
  const chance = sills.at({ night, n, x, y }).at(isEast ? 'east' : 'south');
  if (hasLeaf || chance >= BY_CEILING) return { face: 'floor', on, inside };
  return { face: 'ceiling', on: over(on), inside: over(inside) };
}
