<<<<<<< HEAD
import {
  CUBE_BACKEND,
  entriesSchema,
  LEDGER_PATH,
  overlaid,
} from '@/cube/shared/backend-protocol';
import { alteredBy } from '@/cube/entities/ledger';
import { roomKey } from '@/cube/entities/world';
import { CREATURES, homesAmong } from '@/cube/features/creatures';
import { plantedMaze } from '@/cube/features/player';
=======
import { roomKey } from '@/cube/entities/world';
import { CREATURES, hungIn } from '@/cube/features/creatures';
import { drawingsNow } from '@/cube/features/link';
>>>>>>> origin/main

import { usePolled } from '../../polling';
import { type Waking, wakingOf } from '../../waking';

/** How often the world is asked again, in ms. */
const ASKS_EVERY = 60_000;

/** The creatures whose drawings hang in the world now, each at the restroom its own is in; null while the world is out of reach. */
async function wakingNow(): Promise<Waking[] | null> {
<<<<<<< HEAD
  const answer = await fetch(`${CUBE_BACKEND}${LEDGER_PATH}`).catch(() => null);
  if (answer?.ok !== true) return null;
  const entries = entriesSchema.parse(await answer.json());
  const { drawings } = alteredBy(overlaid(new Map(), entries));
  const homes = homesAmong(plantedMaze, drawings);
  const there = CREATURES.flatMap((creature) => {
    const own = homes.find(([made]) => made === creature);
    return own === undefined ? [] : [wakingOf(creature, roomKey(own[1]))];
=======
  const drawings = await drawingsNow();
  if (drawings === null) return null;
  const homes = new Map(hungIn(drawings));
  return CREATURES.flatMap((creature) => {
    const room = homes.get(creature);
    if (room === undefined) return [];
    return [wakingOf(creature, room, drawings.get(roomKey(room)))];
>>>>>>> origin/main
  });
}

type Known = readonly Waking[] | 'unreachable';

/** Out of reach for a while, what the world last said stands. */
const stillThere = async (last: Known | null): Promise<Known> =>
  (await wakingNow()) ?? last ?? 'unreachable';

/**
 * The creatures there are in the world, kept up to date: null until that is
 * first known, `unreachable` where the world has never answered. An answer that
 * makes no sense throws.
 */
export const useWakings = (): Known | null => usePolled(stillThere, ASKS_EVERY);
