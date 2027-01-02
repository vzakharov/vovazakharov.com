import type { Placed } from '@/scene/shared/lib/plane';

import {
  borderFrom,
  type Corner,
  cornerAt,
  type Crossroads,
  isInTown,
  placeOfCorner,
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

/** Whether the floor has a town so many towns east and south of its first. */
export const isTown = ({ towns }: Towns, at: Spot): boolean =>
  at.every((by) => by >= 0 && by < towns);

/** What is at a place of the floor told from one of its towns. */
type InTown = Placed<Spot> & { town: Town };

/** A corner with a station, in the town it is told from, and the lines that come there. */
export type Halt = InTown & { on: Corner; passing: readonly Pass[] };

/** A stretch of a line from one of its corners to the next, by the town it is in. */
export type Leg = Pass & InTown;

/** The corner a crossroads is of the town at `at`. */
const cornerIn = (at: Spot, [i, j]: Crossroads): Corner =>
  cornerAt(i - TOWN * at[0], j - TOWN * at[1]);

/** The crossroads a corner of the town at `at` is. */
export const crossroadsIn = (at: Spot, corner: Corner): Crossroads => {
  const [x, y] = placeOfCorner(corner);
  return [TOWN * at[0] + x, TOWN * at[1] + y];
};

/**
 * The line that comes to a corner on a side of the town at `at`, as the next
 * town past that side has it; null for any other corner, and where no town is.
 */
export function passBeyond(towns: Towns, at: Spot, on: Corner): Leg | null {
  if (isInTown(on)) return null;
  const [x, y] = placeOfCorner(on);
  const over = (by: number): number => (by === 0 ? -1 : by === TOWN ? 1 : 0);
  const beside: Spot = [at[0] + over(x), at[1] + over(y)];
  if (!isTown(towns, beside)) return null;
  const town = towns.townAt(beside);
  const [pass] =
    town.at.get(cornerAt(x - TOWN * over(x), y - TOWN * over(y))) ?? [];
  if (pass === undefined) {
    throw new Error(`No line goes on into town (${beside.join(', ')})`);
  }
  return { ...pass, at: beside, town };
}

/** The leg along the border that goes east or south of a crossroads; null for one that carries no line. */
export function legBy(
  towns: Towns,
  from: Crossroads,
  isUpright: boolean,
): Leg | null {
  const [i, j] = from;
  const at = [Math.floor(i / TOWN), Math.floor(j / TOWN)] as const;
  if (!isTown(towns, at)) return null;
  const town = towns.townAt(at);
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
