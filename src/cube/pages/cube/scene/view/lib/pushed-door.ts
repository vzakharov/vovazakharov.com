import type { WorldAt } from '@/cube/entities/ledger';
import type { Ajar, Pose } from '@/cube/entities/world';
import { strolled } from '@/cube/widgets/strolls';

import { doorsAjar } from '../../../cast';
import { nearestAjar } from '../../../others';
import type { RoomsInView } from '../../../room';
import type { WithVisitors } from '../../contract';

/**
 * The door somebody else has open before the eye at `pose`, there being one at
 * most: one a being throws open, or else the nearest, in the rooms it sees, that
 * a creature goes through at that instant of the world.
 */
export function pushedAt(
  pose: Pose,
  view: RoomsInView | undefined,
  others: WithVisitors['others'],
  now: WorldAt,
): Ajar | null {
  const flung = others?.ajar(now.epochMs) ?? null;
  if (flung !== null || view === undefined) return flung;
  return nearestAjar(doorsAjar({ ...now, strolled }), pose, view.rooms);
}
