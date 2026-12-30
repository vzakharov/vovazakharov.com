import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import type { Ajar, Pose } from '@/cube/entities/world';

import { doorsAjar, strolled } from '../../../creatures';
import { nearestAjar, widerOf } from '../../../others';
import type { RoomsInView } from '../../../room';

/** The door a frame at `pose` draws open, there being one at most: the body's `own`, one a being has `pushed`, or else the nearest in the rooms it sees that a creature goes through at that instant of the world. */
export function doorSeen(
  [own, pushed]: readonly [Ajar | null, Ajar | null | undefined],
  pose: Pose,
  view: RoomsInView | undefined,
  now: InWorld & AtEpoch,
): Ajar | null {
  const gone =
    view && nearestAjar(doorsAjar({ ...now, strolled }), pose, view.rooms);
  return widerOf(own, pushed ?? gone ?? null);
}
