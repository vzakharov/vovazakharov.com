import type { WithAltered } from '@/cube/entities/ledger';
import type { Room } from '@/cube/entities/world';
import { plantedSetting } from '@/cube/features/player';
import { strolled } from '@/cube/widgets/strolls';

import { waterIn } from '../../../cast';

/** How high the water stands in a room of the world as it is altered by the instant `now` gives, in room sides. */
export const wadingIn =
  ({ altered }: WithAltered, now: () => number) =>
  (room: Room): number =>
    waterIn(room, (asked) => plantedSetting(asked), {
      world: altered(),
      epochMs: now(),
      strolled,
    });
