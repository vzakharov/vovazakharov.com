import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type Crossroads,
  CROSSROADS_ACROSS,
  type Watched,
} from '@/cube/entities/world';
import { plantedMaze } from '@/cube/features/player';

/** How many crossroads are tried for a station: one in five has one. */
const TRIES = 1000;

const Tried = roll.struct({
  metro: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      east: roll.pick(CROSSROADS_ACROSS),
      south: roll.pick(CROSSROADS_ACROSS),
    }),
  ),
});

/** The station `seed` falls on: any one of the floor's, each as likely. */
export function anyStation(seed: number): Watched {
  const { metro } = rollWith(Tried, pathHash(String(seed)));
  for (let nth = 0; nth < TRIES; nth += 1) {
    const { east, south } = metro.at({ nth });
    const watched = plantedMaze.watchedAt([east, south]);
    if (watched !== null) return watched;
  }
  throw new Error(`No station in ${String(TRIES)} crossroads`);
}

/** The crossroads of a station as the page's URL ends in them: digits and a hyphen alone, which is all an Artifact's may. */
export const fragmentOf = ([east, south]: Crossroads): string =>
  `#${String(east)}-${String(south)}`;

/** The station a page's URL ends in; null where it ends in none. */
export function stationIn(fragment: string): Watched | null {
  const [, east, south] = /^#(\d{1,4})-(\d{1,4})$/.exec(fragment) ?? [];
  if (east === undefined || south === undefined) return null;
  const at: Crossroads = [Number(east), Number(south)];
  return at.every((on) => on < CROSSROADS_ACROSS)
    ? plantedMaze.watchedAt(at)
    : null;
}
