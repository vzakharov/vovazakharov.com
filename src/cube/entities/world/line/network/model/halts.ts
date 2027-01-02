import type { Placed } from '@/scene/shared/lib/plane';

import {
  borderFrom,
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

/** A stretch of a line from one of its corners to the next, by the town it is in. */
export type Leg = Pass & InTown;

/** The corner a crossroads is of the town at `at`. */
const cornerIn = (at: Spot, [i, j]: Crossroads): Corner =>
  cornerAt(i - TOWN * at[0], j - TOWN * at[1]);

/** The leg along the border that goes east or south of a crossroads; null for one that carries no line. */
export function legBy(
  { townAt, towns }: Towns,
  from: Crossroads,
  isUpright: boolean,
): Leg | null {
  const [i, j] = from;
  const at = [Math.floor(i / TOWN), Math.floor(j / TOWN)] as const;
  if (at.some((on) => on < 0 || on >= towns)) return null;
  const town = townAt(at);
  const pass = town.along.get(borderFrom(cornerIn(at, from), isUpright));
  return pass === undefined ? null : { at, town, ...pass };
}

/** The station at a crossroads; null where there is none. */
export function haltBy(
  { townAt, towns }: Towns,
  crossroads: Crossroads,
): Halt | null {
  const [i, j] = crossroads;
  // A corner on a side of a town is the next one's too, which tells the same.
  const inTown = (on: number): number =>
    Math.min(towns - 1, Math.floor(on / TOWN));
  const at = [inTown(i), inTown(j)] as const;
  if (at.some((on) => on < 0)) return null;
  const town = townAt(at);
  const on = cornerIn(at, crossroads);
  const passing = town.at.get(on);
  const isHalt =
    passing?.some(({ line, nthCorner }) => line.stops.has(nthCorner)) ?? false;
  return passing !== undefined && isHalt ? { at, town, on, passing } : null;
}
