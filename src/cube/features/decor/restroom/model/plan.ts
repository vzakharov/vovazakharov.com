import { pick } from '@/kernel/shared/lib/collections';
import type { Ranged, Turned } from '@/kernel/shared/typings';

import { clamp, lerp } from '@/scene/shared/lib/ease';

import { METRE, ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Setting } from '@/cube/entities/world';

import { clockLook, type HungClock } from '../../clock';
import { type Bounds, clearZones, column, isClear, waysIn } from '../../place';
import type { Varied } from '../../tools';
import { type Bank, bankOf, type VariedRun } from './bank';
import {
  chosen,
  type Draws,
  drawsOf,
  HUNG_THINGS,
  type HungThing,
  varying,
} from './draws';
import {
  apart,
  footprint,
  hangingRuns,
  longOf,
  type Midway,
  midwayOf,
  type OnWall,
  PLASTER,
  type Run,
} from './runs';

/** The floor in metres kept bare before a bank of stalls and sinks, and in from the door. */
const BEFORE = { stalls: 0.75, sinks: 0.6, door: 2 };

/** How far out sinks and urinals reach, and a mop in its bucket. */
const DEEP = { sinks: 0.56, urinals: 0.4, mop: 0.45 };

/** How far to every side of the room's middle, in room sides, nothing stands: a body may land there. */
const MIDDLE = 0.1;

/** How often a thing hangs in a restroom, and how much of a wall and how far out of it it takes, in metres. */
const HUNG_AS: Readonly<
  Record<HungThing, { share: number; size: readonly [number, number] }>
> = {
  dryer: { share: 0.65, size: [0.45, 0.24] },
  // With its bin under it.
  towels: { share: 0.6, size: [0.5, 0.46] },
  'changing-table': { share: 0.3, size: [1, 0.24] },
};

/**
 * How much of a wall and how far out of it the clock takes, in metres, and how
 * high its middle is, in room sides: on a wall of its own, and between the
 * sinks' mirrors and the ceiling where no wall is left.
 */
const CLOCK = {
  size: [0.44, 0.08],
  hungAt: { alone: 1.88 * METRE, overSinks: 2.12 * METRE },
} as const;

/** Fixtures of a kind along a wall, each as wide as the next. */
export type Row = VariedRun & {
  /** Where along the wall the middle of each is. */
  middles: readonly number[];
};

/** A place on a wall, about a point along it. */
type About = OnWall & Midway;

const aboutMiddle = (run: Run): About => ({
  ...pick(run, 'wall'),
  midway: midwayOf(run),
});

/** One thing on a wall or against it. */
type Fitted = About & Varied;

/** One thing stood on the open floor at `[east, south]`, in metres. */
type Loose = Varied & Turned & { at: readonly [number, number] };

export type RestroomPlan = {
  bank: Bank;
  sinks: Row;
  urinals: Row | null;
  clock: About & HungClock;
  hung: ReadonlyArray<Fitted & { as: HungThing }>;
  /** Pipes under the ceiling over the bank. */
  pipes: Varied | null;
  sign: Loose | null;
  mop: Fitted | null;
};

/** How few and how many of a fixture stand in a row, and how wide each is, in metres. */
type Fixture = Ranged & { spaced: number };

/** `count` of the way from the fewest of a fixture to as many as `run` takes, `along` it as far as there is room. */
function rowIn(
  run: Run,
  { from: fewest, to: most, spaced }: Fixture,
  { count, along = 0.5, look }: Draws['urinals'] & { along?: number },
): Row {
  const room = clamp(Math.floor(longOf(run) / spaced), 1, most);
  const least = Math.min(fewest, room);
  const fixtures = least + Math.floor(count * (room - least + 1));
  const from = run.from + along * (longOf(run) - fixtures * spaced);
  return {
    ...run,
    from,
    to: from + fixtures * spaced,
    middles: Array.from(
      { length: fixtures },
      (_, i) => from + (i + 0.5) * spaced,
    ),
    vary: varying(look),
  };
}

const longestFirst = (runs: readonly Run[]): Run[] =>
  runs.toSorted((a, b) => longOf(b) - longOf(a));

/** The stretches `wide` metres long at either end of each of `runs`, nearest to `beside` first. */
const endsNear = (runs: readonly Run[], wide: number, beside: Run): Run[] =>
  runs
    .flatMap((run) => [
      { ...run, to: run.from + wide },
      { ...run, from: run.to - wide },
    ])
    .toSorted((a, b) => apart(a, beside) - apart(b, beside));

/** The column `reach` metres to every side of `[x, z]`, in metres. */
const squareAt = (x: number, z: number, reach: number): Bounds =>
  column(
    (x - reach) / ROOM_METRES,
    (z - reach) / ROOM_METRES,
    (x + reach) / ROOM_METRES,
    (z + reach) / ROOM_METRES,
  );

/** Tries of a spot on the open floor before the room goes without what would stand there. */
const TRIES = 8;

/** Where on the floor something `reach` metres about its middle stands clear of `taken`. */
function looseIn(
  { look, spot }: ReturnType<Draws['loose']['at']>,
  reach: number,
  taken: readonly Bounds[],
): Loose | null {
  const { from, to } = PLASTER;
  for (let t = 0; t < TRIES; t += 1) {
    const { u, v } = spot.at({ t });
    const x = lerp(from + reach, to - reach, u);
    const z = lerp(from + reach, to - reach, v);
    if (isClear(squareAt(x, z, reach), taken)) {
      return { at: [x, z], turn: look.at({ k: 0 }), vary: varying(look) };
    }
  }
  return null;
}

/**
 * How the restroom `setting` is laid out: a bank of stalls, sinks across the
 * bare floor from it, urinals now and then, a clock, and what hangs and stands
 * about them, all clear of `clearZones` and of the room's middle. The same
 * setting gives the same plan.
 */
export function restroomPlan(setting: Setting): RestroomPlan {
  const draws = drawsOf(setting.grain);
  const taken: Bounds[] = [
    ...clearZones(setting),
    column(0.5 - MIDDLE, 0.5 - MIDDLE, 0.5 + MIDDLE, 0.5 + MIDDLE),
  ];
  const bank = bankOf(setting, draws, [
    ...taken,
    ...waysIn(setting, BEFORE.door / ROOM_METRES),
  ]);
  taken.push(footprint(bank, bank.deep + BEFORE.stalls));

  const byLength = longestFirst(hangingRuns(DEEP.sinks, taken, 0.8));
  const forSinks =
    chosen(
      byLength.filter((run) => longOf(run) >= 2.2),
      draws.sinks.place,
    ) ?? byLength[0];
  if (forSinks === undefined) throw new Error('No wall for a restroom’s sinks');
  const sinks = rowIn(
    forSinks,
    { from: 2, to: 4, spaced: 0.78 },
    { here: 0, ...draws.sinks },
  );
  taken.push(footprint(sinks, DEEP.sinks + BEFORE.sinks));

  const [forUrinals] = longestFirst(hangingRuns(DEEP.urinals, taken, 1.5));
  const urinals =
    forUrinals === undefined || draws.urinals.here > 0.6
      ? null
      : rowIn(forUrinals, { from: 2, to: 4, spaced: 0.72 }, draws.urinals);
  if (urinals !== null) taken.push(footprint(urinals, DEEP.urinals));

  /** `wide` metres of wall free as near to `beside` as there are, taken `deep` metres out. */
  const taking = (beside: Run, wide: number, deep: number): About | null => {
    const [run] = endsNear(hangingRuns(deep, taken, wide), wide, beside);
    if (run === undefined) return null;
    taken.push(footprint(run, deep));
    return aboutMiddle(run);
  };

  const ownWall = taking(sinks, ...CLOCK.size);
  const clock = {
    ...(ownWall ?? aboutMiddle(sinks)),
    hungAt: CLOCK.hungAt[ownWall === null ? 'overSinks' : 'alone'],
    look: clockLook(varying(draws.clock.look)),
  };

  const hung = HUNG_THINGS.flatMap((as) => {
    const { here, look } = draws.hung.at(as);
    const { share, size } = HUNG_AS[as];
    const about = here < share ? taking(sinks, ...size) : null;
    return about === null ? [] : [{ as, ...about, vary: varying(look) }];
  });

  const mopped = draws.loose.at('mop');
  const about = mopped.here < 0.22 ? taking(bank, 0.5, DEEP.mop) : null;
  const signed = draws.loose.at('wet-floor-sign');
  const piped = draws.loose.at('pipes');
  return {
    bank,
    sinks,
    urinals,
    clock,
    hung,
    pipes: piped.here < 0.6 ? { vary: varying(piped.look) } : null,
    mop: about === null ? null : { ...about, vary: varying(mopped.look) },
    sign: signed.here < 0.3 ? looseIn(signed, 0.3, taken) : null,
  };
}
