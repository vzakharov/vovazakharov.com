import { pick } from '@/kernel/shared/lib/collections';

import {
  encodeAddress,
  maze,
  mazeDoored,
  planted,
  roomAt,
  settingOf,
  traits,
} from '@/cube/entities/world';
import { restroomClockIn } from '@/cube/features/decor';
import type { Creature } from '@/cube/features/happenings';

import type { Waking } from './nights';
import { standAtPin } from './stand-at-pin';

const walls = mazeDoored(maze(planted));
const looks = traits(planted.seed);

/** Where the page finds the `game` its creature is in, and the `picture` of its drawing. */
type Whereabouts = { game: string; picture: string };

/** What the page tells of `creature`. */
export async function wakingOf(
  creature: Creature,
  { game, picture }: Whereabouts,
): Promise<Waking> {
  const { restroom } = creature;
  const setting = settingOf(walls, looks, roomAt(restroom), null);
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
