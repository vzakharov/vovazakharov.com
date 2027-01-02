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
import { type Pass, THROUGH_LINES, type Town } from './lines';

/** All the towns of the metro's floor. */
export type Towns = {
  /** The town so many towns east and south of the floor's first. */
  townAt: (at: Spot) => Town;
  /** How many towns a side of the floor is. */
  towns: number;
};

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
export function passBeyond(
  { townAt, towns }: Towns,
  at: Spot,
  on: Corner,
): Leg | null {
  if (isInTown(on)) return null;
  const [x, y] = placeOfCorner(on);
  const over = (by: number): number => (by === 0 ? -1 : by === TOWN ? 1 : 0);
  const beside: Spot = [at[0] + over(x), at[1] + over(y)];
  if (beside.some((by) => by < 0 || by >= towns)) return null;
  const town = townAt(beside);
  const [pass] =
    town.at.get(cornerAt(x - TOWN * over(x), y - TOWN * over(y))) ?? [];
  if (pass === undefined) {
    throw new Error(`No line goes on into town (${beside.join(', ')})`);
  }
  return { ...pass, at: beside, town };
}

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

/** What goes as far as a crossroads. */
export type Bound = { to: Crossroads };

/** A way a line goes on from a station to the one it ends at, `by` the first crossroads on it and `past` every one, both of those among them. */
export type Course = Bound & { by: Crossroads; past: readonly Crossroads[] };

/**
 * The crossroads a line goes by from a corner of its town, by `step` along its
 * corners, as far as the station it ends at. Those that go on from town to town
 * mostly come back round to where they began, be it thousands of towns later,
 * and the rest end at the floor's edge: so each is taken to end at the next hub,
 * where its colour does.
 */
function pastBy(
  towns: Towns,
  { at, town, line, nthCorner }: Leg,
  step: -1 | 1,
): Crossroads[] {
  const { corners } = line;
  const { hub, lines } = town;
  const isHubAhead =
    lines.indexOf(line) < THROUGH_LINES &&
    (corners.indexOf(hub) - nthCorner) * step > 0;
  const onward =
    step === 1
      ? corners.slice(nthCorner + 1)
      : corners.slice(0, nthCorner).toReversed();
  const inTown = isHubAhead ? onward.slice(0, onward.indexOf(hub) + 1) : onward;
  const past = inTown.map((corner) => crossroadsIn(at, corner));
  if (isHubAhead) return past;
  const last = onward.at(-1) ?? corners[nthCorner];
  const beyond = last === undefined ? null : passBeyond(towns, at, last);
  return beyond === null
    ? past
    : [...past, ...pastBy(towns, beyond, beyond.nthCorner === 0 ? 1 : -1)];
}

/**
 * The ways each line at a station goes on from there, line by line as `passing`
 * has them: two, or one from where a line ends.
 */
export const coursesFrom = (
  towns: Towns,
  { at, town, passing }: Halt,
): ReadonlyArray<readonly Course[]> =>
  passing.map((pass) =>
    ([-1, 1] as const).flatMap((step) => {
      const past = pastBy(towns, { at, town, ...pass }, step);
      const [by, to] = [past[0], past.at(-1)];
      return by === undefined || to === undefined ? [] : [{ by, to, past }];
    }),
  );
