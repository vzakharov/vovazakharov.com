import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import { roomKey } from '@/cube/entities/world';
import { outingOf } from '@/cube/features/creatures';
import type { RestroomClock } from '@/cube/features/decor';
import { type Happening, NOTHING } from '@/cube/features/happenings';

import { catInAMug } from '../../cat-in-a-mug';
import { dancingOne } from '../../dancing-one';
import type { CreatureAct, SheetThere } from '../../scene';
import { sidelong } from '../../sidelong';

/** What each creature does with its night, by its `name`. */
const CAST: Readonly<Record<string, CreatureAct>> = {
  sidelong,
  'dancing-one': dancingOne,
  'cat-in-a-mug': catInAMug,
};

/** A restroom a creature may be out in: as it stands, by what clock, and where its sheet hangs. */
type Haunt = SheetThere & { clock: RestroomClock };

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
