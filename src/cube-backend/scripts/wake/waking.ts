import { pick } from '@/kernel/shared/lib/collections';

import { encodeAddress, planted, roomAt } from '@/cube/entities/world';
import { restroomClockIn } from '@/cube/features/decor';
import type { Creature } from '@/cube/features/happenings';

import type { Waking } from './nights';
import { standAtPin } from './stand-at-pin';

import { plantedSetting } from '@/cube/scripts/lib/planted-rooms';

/** Where the page finds the `game` its creature is in, and the `picture` of its drawing. */
type Whereabouts = { game: string; picture: string };

/** What the page tells of `creature`. */
export async function wakingOf(
  creature: Creature,
  { game, picture }: Whereabouts,
): Promise<Waking> {
  const { restroom } = creature;
  const setting = plantedSetting(roomAt(restroom));
  const clock = restroomClockIn(setting);
  if (clock === null) throw new Error(`${restroom} is no restroom`);
  const address = await encodeAddress(planted, {
    hatch: null,
    fell: 1,
    at: standAtPin(setting),
  });
  return {
    ...pick(creature, 'name', 'whatItIs', 'restroom'),
    ...pick(clock, 'pace'),
    picture,
    link: `${game}#${address}`,
  };
}
