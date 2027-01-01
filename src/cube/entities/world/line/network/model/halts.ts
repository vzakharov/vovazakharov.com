import type { Placed } from '@/scene/shared/lib/plane';

import {
  type Corner,
  cornerAt,
  type Crossroads,
  type Spot,
  TOWN,
} from '../../grid';
import type { Pass, Town } from './lines';

/** All the towns of the metro's floor. */
export type Towns = {
  /** The town so many towns east and south of the floor's first. */
  townAt: (at: Spot) => Town;
  /** How many towns a side of the floor is. */
  towns: number;
};

/** What is at a place of the floor told from one of its towns. */
export type InTown = Placed<Spot> & { town: Town };

/** A corner with a station, in the town it is told from, and the lines that come there. */
export type Halt = InTown & { on: Corner; passing: readonly Pass[] };

/** The station at a crossroads; null where there is none. */
export function haltBy(
  { townAt, towns }: Towns,
  [i, j]: Crossroads,
): Halt | null {
  // A corner on a side of a town is the next one's too, which tells the same.
  const inTown = (on: number): number =>
    Math.min(towns - 1, Math.floor(on / TOWN));
  const at = [inTown(i), inTown(j)] as const;
  if (at.some((on) => on < 0)) return null;
  const town = townAt(at);
  const on = cornerAt(i - TOWN * at[0], j - TOWN * at[1]);
  const passing = town.at.get(on);
  const isHalt =
    passing?.some(({ line, nthCorner }) => line.stops.has(nthCorner)) ?? false;
  return passing !== undefined && isHalt ? { at, town, on, passing } : null;
}
