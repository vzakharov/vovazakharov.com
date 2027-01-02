/**
 * A line as its trains know it: every crossroads it goes by, from the one end
 * to the other, or once round. It comes out the same whichever stretch of it is
 * asked about, so that whoever is by any part of a line has the same trains on
 * it.
 */
import type { Numbered } from '@/kernel/shared/typings';

import { type Crossroads, isSameSpot, TOWN } from '../../grid';
import { circledBy, isThrough, pastBy } from './courses';
import { crossroadsIn, haltBy, type Leg, legBy, type Towns } from './halts';

/** A border of the floor's regions: the one that goes east of a crossroads, or south of it. */
export type FloorBorder = readonly [from: Crossroads, isUpright: boolean];

/** Whether a line goes round and round, or has two ends. */
type Circling = { isCircle: boolean };

/** The crossroads a line goes by, in turn: on a circle line each once, the first following the last. */
type Gone = Circling & { past: readonly Crossroads[] };

/** What is known of a line wherever it goes. */
export type LineToldOf = Numbered &
  Circling & {
    /** How many other lines call at its stations. */
    met: number;
  };

/**
 * A whole line, by the number of the first of its borders along the floor, a
 * border having one line at most. It is gone along the way that border is told:
 * east, or south.
 */
export type WholeLine = LineToldOf &
  Gone & {
    /** Which of `past`, by their places in it, have a station. */
    halts: readonly number[];
    /** The next crossroads past its first and past its last, where the track goes on as another line's: a Central. */
    beyond: readonly [Crossroads | null, Crossroads | null];
  };

/** How many crossroads are along a side of the floor. */
const crossroadsAcross = ({ towns }: Towns): number => towns * TOWN + 1;

/** The border between two crossroads next to each other. */
export const stretchBetween = (a: Crossroads, b: Crossroads): FloorBorder => [
  [Math.min(a[0], b[0]), Math.min(a[1], b[1])],
  a[0] === b[0],
];

const numberOf = (towns: Towns, [[i, j], isUpright]: FloorBorder): number =>
  2 * (j * crossroadsAcross(towns) + i) + (isUpright ? 1 : 0);

/** The border of that number. */
function borderNumbered(towns: Towns, number: number): FloorBorder {
  const [across, from] = [crossroadsAcross(towns), Math.floor(number / 2)];
  return [[from % across, Math.floor(from / across)], number % 2 === 1];
}

/** The borders a line goes along, in turn. */
const stretchesOf = ({ past, isCircle }: Gone): readonly FloorBorder[] =>
  past.flatMap((at, nth) => {
    const next = past[nth + 1] ?? (isCircle ? past[0] : undefined);
    return next === undefined ? [] : [stretchBetween(at, next)];
  });

/** The same line gone along the way the first of its borders along the floor is told, a circle line from that border on. */
function inOrder(towns: Towns, gone: Gone): Numbered & Gone {
  const numbers = stretchesOf(gone).map((border) => numberOf(towns, border));
  const number = Math.min(...numbers);
  const [from] = borderNumbered(towns, number);
  const { past, isCircle } = gone;
  const isOnward = isSameSpot(past[numbers.indexOf(number)] ?? from, from);
  const turned = isOnward ? past : past.toReversed();
  const start = isCircle ? turned.findIndex((at) => isSameSpot(at, from)) : 0;
  return {
    number,
    past: [...turned.slice(start), ...turned.slice(0, start)],
    isCircle,
  };
}

/** The crossroads the track goes on to past `end`, where a line that came there from `before` ends, as another's; null where it ends with the line. */
function beyondBy(
  towns: Towns,
  before: Crossroads,
  end: Crossroads,
): Crossroads | null {
  const leg = legBy(towns, ...stretchBetween(before, end));
  if (leg === null) return null;
  const { at, line, nthCorner: nth } = leg;
  const from = line.corners[nth];
  const isBack = from !== undefined && isSameSpot(crossroadsIn(at, from), end);
  const next = line.corners[isBack ? nth - 1 : nth + 2];
  return next === undefined ? null : crossroadsIn(at, next);
}

/** The crossroads that the line of a leg goes by, from the one end it is told to, to the other. */
function goneBy(towns: Towns, leg: Leg): Gone {
  const { at, town, line, nthCorner } = leg;
  const corner = line.corners[nthCorner];
  if (corner === undefined) throw new RangeError('A leg from no corner');
  const own = crossroadsIn(at, corner);
  if (circledBy(towns, leg) !== null) {
    const round = pastBy(towns, leg, 1, { home: own });
    return { past: [own, ...round.slice(0, -1)], isCircle: true };
  }
  const isFromHub = isThrough(leg) && corner === town.hub;
  const behind = isFromHub ? [] : pastBy(towns, leg, -1, { home: null });
  const ahead = pastBy(towns, leg, 1, { home: null });
  return { past: [...behind.toReversed(), own, ...ahead], isCircle: false };
}

/** How many lines call at the stations a line goes by, but for itself. */
function metBy(towns: Towns, gone: Gone): number {
  const own = new Set(
    stretchesOf(gone).map((border) => legBy(towns, ...border)?.line),
  );
  const calling = new Set(
    gone.past.flatMap((at) =>
      (haltBy(towns, at)?.passing ?? []).map(({ line }) => line),
    ),
  );
  return [...calling].filter((line) => !own.has(line)).length;
}

/** The whole line a leg is of. */
export function wholeLine(towns: Towns, leg: Leg): WholeLine {
  const gone = inOrder(towns, goneBy(towns, leg));
  const { past, isCircle } = gone;
  const beyond = (
    end: Crossroads | undefined,
    before: Crossroads | undefined,
  ): Crossroads | null =>
    isCircle || end === undefined || before === undefined
      ? null
      : beyondBy(towns, before, end);
  return {
    ...gone,
    halts: past.flatMap((at, nth) => (haltBy(towns, at) === null ? [] : [nth])),
    beyond: [beyond(past[0], past[1]), beyond(past.at(-1), past.at(-2))],
    met: metBy(towns, gone),
  };
}

/** The whole line of that number; null where no line has it. */
export function lineNumbered(towns: Towns, number: number): WholeLine | null {
  const leg = legBy(towns, ...borderNumbered(towns, number));
  const whole = leg && wholeLine(towns, leg);
  return whole?.number === number ? whole : null;
}
