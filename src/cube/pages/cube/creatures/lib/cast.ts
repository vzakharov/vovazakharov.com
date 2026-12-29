import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import { roomKey, type Setting } from '@/cube/entities/world';
import type { PinSpot, RestroomClock } from '@/cube/features/decor';
import { type Happening, NOTHING, outingOf } from '@/cube/features/happenings';

import { dancingOne } from './dancing-one';
import type { CreatureAct } from './scene';
import { sidelong } from './sidelong';

/** What each creature does with its night, by its `name`. */
const CAST: Readonly<Record<string, CreatureAct>> = {
  sidelong,
  'dancing-one': dancingOne,
};

/** A restroom a creature may be out in: as it stands, by what clock, and where its sheet hangs. */
type Haunt = { setting: Setting; clock: RestroomClock; spot: PinSpot };

/** What the creature of the restroom `haunt` shows and sounds like at an instant of `world`; `NOTHING` by day, and where none was made. */
export function creaturesOut(
  { setting, clock, spot }: Haunt,
  { world, epochMs }: InWorld & AtEpoch,
): Happening {
  const key = roomKey(setting.room);
  const outing = outingOf(key, world.drawings.get(key), clock.pace, {
    epochMs,
  });
  if (outing === null) return NOTHING;
  const { name } = outing.creature;
  const act = CAST[name];
  if (act === undefined) throw new Error(`Nobody told ${name} what to do`);
  return act({ ...outing, epochMs, setting, spot });
}
