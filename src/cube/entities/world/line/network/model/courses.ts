/**
 * Where a line leads from a station. A town's own has two ends. One that goes on
 * from town to town mostly comes back round to where it began, be it thousands
 * of towns later, and otherwise ends at the floor's edge. So it is told as far
 * as the next hub either way, where its colour changes, unless it goes round
 * the one place four towns meet at, which makes it a circle line, told whole.
 */
import {
  type Corner,
  type Crossroads,
  isSameSpot,
  placeOfCorner,
  type Spot,
  TOWN,
} from '../../grid';
import {
  crossroadsIn,
  type Halt,
  haltBy,
  isTown,
  type Leg,
  passBeyond,
  type Towns,
} from './halts';
import { THROUGH_LINES } from './lines';

/** What goes as far as a crossroads. */
export type Bound = { to: Crossroads };

/** Whether a line goes round and round, or has two ends. */
export type Circling = { isCircle: boolean };

/** The crossroads a line goes by, in turn. */
export type Gone = Circling & { past: readonly Crossroads[] };

/**
 * A way a line goes on from a station to the one it ends at, `by` the first
 * crossroads on it and `past` every one, both of those among them. On a circle
 * line, which has no end, it is the next station it goes to, and `past` is all
 * the way round to the station itself.
 */
export type Course = Bound & Gone & { by: Crossroads };

/** Whether a leg is of a line that goes on from town to town. */
export const isThrough = ({ town, line }: Leg): boolean =>
  town.lines.indexOf(line) < THROUGH_LINES;

/** The place towns meet at that a through line of the town at `at` turns about, in towns from the floor's first: it comes in over the west or east side, and goes out over the north or south one. */
function turnedAbout(at: Spot, corners: readonly Corner[]): Spot | null {
  const [first, last] = [corners[0], corners.at(-1)];
  if (first === undefined || last === undefined) return null;
  return [
    at[0] + placeOfCorner(first)[0] / TOWN,
    at[1] + placeOfCorner(last)[1] / TOWN,
  ];
}

/** The four towns that meet at a place, each by how far it is from the last of them. */
const ABOUT = [
  [-1, -1],
  [0, -1],
  [-1, 0],
  [0, 0],
] as const;

/** The place a leg's line goes round, where that is a circle line; null where it is none. */
export function circledBy(towns: Towns, leg: Leg): Spot | null {
  if (!isThrough(leg)) return null;
  const middle = turnedAbout(leg.at, leg.line.corners);
  if (middle === null) return null;
  const isRound = ABOUT.every(([x, y]) => {
    const beside: Spot = [middle[0] + x, middle[1] + y];
    if (!isTown(towns, beside)) return false;
    return towns
      .townAt(beside)
      .lines.slice(0, THROUGH_LINES)
      .some(({ corners }) => {
        const about = turnedAbout(beside, corners);
        return about !== null && isSameSpot(about, middle);
      });
  });
  return isRound ? middle : null;
}

/** How far a line is told: as far as the crossroads `home`, which it comes back to, or, with none, the next hub. */
type Told = { home: Crossroads | null };

/** The crossroads a line goes by from a corner of its town, by `step` along its corners, as far as it is told. */
export function pastBy(
  towns: Towns,
  leg: Leg,
  step: -1 | 1,
  told: Told,
): Crossroads[] {
  const { at, town, line, nthCorner } = leg;
  const { corners } = line;
  const isLast = (corner: Corner): boolean =>
    told.home === null
      ? isThrough(leg) && corner === town.hub
      : isSameSpot(crossroadsIn(at, corner), told.home);
  const onward =
    step === 1
      ? corners.slice(nthCorner + 1)
      : corners.slice(0, nthCorner).toReversed();
  const nthLast = onward.findIndex((corner) => isLast(corner));
  const inTown = nthLast === -1 ? onward : onward.slice(0, nthLast + 1);
  const past = inTown.map((corner) => crossroadsIn(at, corner));
  if (nthLast !== -1) return past;
  const last = onward.at(-1) ?? corners[nthCorner];
  const beyond = last === undefined ? null : passBeyond(towns, at, last);
  return beyond === null
    ? past
    : [
        ...past,
        ...pastBy(towns, beyond, beyond.nthCorner === 0 ? 1 : -1, told),
      ];
}

/** Whether a leg's line ends at its first corner, and at its last: a line of a hub's does there, its track going on as another's. */
export function endsOf(
  towns: Towns,
  leg: Leg,
): readonly [first: boolean, last: boolean] {
  if (circledBy(towns, leg) !== null) return [false, false];
  const { at, town, line, nthCorner } = leg;
  const isEnd = (nth: number): boolean => {
    const corner = line.corners[nth];
    if (corner === undefined) return false;
    if (isThrough(leg) && corner === town.hub) return true;
    const isLast = nth === 0 || nth === line.corners.length - 1;
    return isLast && passBeyond(towns, at, corner) === null;
  };
  return [isEnd(nthCorner), isEnd(nthCorner + 1)];
}

/**
 * The ways each line at a station goes on from there, line by line as `passing`
 * has them: two, or one from where a line ends.
 */
export const coursesFrom = (
  towns: Towns,
  { at, town, on, passing }: Halt,
): ReadonlyArray<readonly Course[]> =>
  passing.map((pass) => {
    const leg: Leg = { at, town, ...pass };
    const isCircle = circledBy(towns, leg) !== null;
    const told: Told = { home: isCircle ? crossroadsIn(at, on) : null };
    return ([-1, 1] as const).flatMap((step) => {
      const past = pastBy(towns, leg, step, told);
      const next = past.find((one) => haltBy(towns, one) !== null);
      const [by, to] = [past[0], isCircle ? next : past.at(-1)];
      return by && to ? [{ by, to, past, isCircle }] : [];
    });
  });
