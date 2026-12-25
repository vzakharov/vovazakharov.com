import { clamp, lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, type Rolled, rollWith } from '@/dice/shared/roll';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Setting } from '@/cube/entities/world';

import { type Bounds, clearZones, column, isClear } from '../../place';
import type { Vary } from '../../tools';
import {
  ENDS,
  footprint,
  freeRuns,
  lengthOf,
  type OnSide,
  type Run,
  SIDES,
} from './runs';

/** A stall's sizes in metres, and how many stand in one bank. */
const STALL = {
  least: 0.86,
  most: 1.02,
  /** The one wide enough to turn a wheelchair in, where there is one. */
  roomy: 1.5,
  fewest: 2,
  many: 5,
} as const;

/** The floor in metres kept bare before a bank of stalls, and before sinks. */
const BEFORE = { stalls: 0.75, sinks: 0.6 };

/** How far out sinks and urinals reach, and what hangs on a wall. */
const DEEP = { sinks: 0.56, urinals: 0.4, hung: 0.24 };

/** How far off a corner, in metres, whatever hangs on a wall keeps: past the pillar in it. */
const CORNER = 0.26;

/** How far to every side of the room's middle nothing stands: a body may land there. */
const MIDDLE = 0.1;

const unit = roll.uniform(0, 1);
const looks = roll.over(roll.key({ k: roll.int }), unit);

/** What there may be on a wall besides stalls and sinks, in the order it is found room. */
const HUNG = [
  { as: 'dryer', share: 0.65, wide: 0.45 },
  { as: 'towels', share: 0.6, wide: 0.5 },
  { as: 'changing-table', share: 0.3, wide: 1 },
] as const;
type HungName = (typeof HUNG)[number]['as'];

const Rolls = roll.struct({
  restroom: roll.struct({
    bank: roll.struct({
      side: unit,
      count: unit,
      corner: unit,
      deep: unit,
      roomy: unit,
      hinge: unit,
      pinned: unit,
      look: looks,
    }),
    stall: roll.over(
      roll.key({ i: roll.int }),
      roll.struct({ shut: unit, angle: unit, look: looks }),
    ),
    sinks: roll.struct({ side: unit, count: unit, along: unit, look: looks }),
    urinals: roll.struct({ here: unit, count: unit, look: looks }),
    hung: roll.over(
      roll.key(HUNG.map(({ as }) => as)),
      roll.struct({ here: unit, along: unit, look: looks }),
    ),
    loose: roll.over(
      roll.key(['wet-floor-sign', 'mop', 'pipes']),
      roll.struct({
        here: unit,
        look: looks,
        spot: roll.over(
          roll.key({ t: roll.int }),
          roll.struct({ u: unit, v: unit }),
        ),
      }),
    ),
  }),
});
type Draws = Rolled<typeof Rolls>['restroom'];

/** Something with looks of its own. */
type Varied = { vary: Vary };

/** One stall of a bank, and its door: the middle of the way in, and how far in it has swung. */
export type Stall = Run &
  Varied & { door: { at: number; angle: number; hinge: 'left' | 'right' } };

/** A row of stalls along a wall, `deep` metres out from it. */
export type Bank = Run &
  Varied & {
    deep: number;
    stalls: readonly Stall[];
    /** The stall whose shut door a drawing hangs on. */
    pinned: Stall;
  };

/** A row of `count` of a fixture evenly along a wall. */
export type Row = Run & Varied & { count: number };

/** One thing on a wall, its middle `at` metres along. */
export type Fitted = OnSide & Varied & { as: HungName; at: number };

/** One thing stood on the floor at `[u, v]`, in metres from the room's north-west corner. */
export type Loose = Varied & { at: readonly [number, number]; turn: number };

export type RestroomPlan = {
  bank: Bank;
  sinks: Row;
  urinals: Row | null;
  hung: readonly Fitted[];
  /** Pipes under the ceiling over the bank. */
  pipes: Varied | null;
  sign: Loose | null;
  mop: (OnSide & Varied & { at: number }) | null;
};

const chosen = <T>(options: readonly T[], at: number): T | undefined =>
  options[Math.floor(at * options.length)];

type VaryingLook = { at: (key: { k: number }) => number };

const varying =
  (look: VaryingLook): Vary =>
  (k) =>
    look.at({ k });

/** `runs` clear of the pillars in the corners, those left no `least` long dropped. */
const offCorners = (runs: readonly Run[], least: number): Run[] =>
  runs
    .map((run) => ({
      ...run,
      from: Math.max(run.from, CORNER),
      to: Math.min(run.to, ROOM_METRES - CORNER),
    }))
    .filter((run) => lengthOf(run) >= least);

/** The bank `draws` stands in one of the rooms' stretches clear of `taken`: across from the door or beside it where it can. */
function bankOf(
  { doors }: Setting,
  { bank: draw, stall }: Draws,
  taken: readonly Bounds[],
): Bank {
  const deep = lerp(1.45, 1.58, draw.deep);
  const fits = SIDES.flatMap((side) => freeRuns(side, deep, taken))
    .map((run) => ({
      run,
      most: Math.min(STALL.many, Math.floor(lengthOf(run) / STALL.least)),
    }))
    .filter(({ most }) => most >= STALL.fewest);
  const facing = fits.filter(({ run }) => !doors[run.side]);
  const pool = facing.length > 0 ? facing : fits;
  const roomiest = Math.max(...pool.map(({ most }) => most));
  const fit = chosen(
    pool.filter(({ most }) => most >= Math.min(roomiest, 3)),
    draw.side,
  );
  if (fit === undefined) throw new Error('No wall for a restroom’s stalls');
  const { run, most } = fit;
  const fewest = Math.min(most, 3);
  const count = fewest + Math.floor(draw.count * (most - fewest + 1));
  const spare = lengthOf(run) - count * STALL.least;
  const isRoomy = draw.roomy < 0.4 && spare > STALL.roomy - STALL.least + 0.1;
  const even = Math.min(
    (lengthOf(run) - (isRoomy ? STALL.roomy : 0)) / (count - (isRoomy ? 1 : 0)),
    STALL.most,
  );
  const wides = Array.from({ length: count }, (_, i) =>
    isRoomy && i === count - 1 ? STALL.roomy : even,
  );
  const whole = wides.reduce((sum, wide) => sum + wide, 0);
  const isLeft = draw.corner < 0.5;
  // From the corner it stands in out: the roomy one is the last of them.
  let from = isLeft ? run.from : run.to;
  const hinge = draw.hinge < 0.5 ? 'left' : 'right';
  const spans = wides.map((wide) => {
    const span = isLeft
      ? { from, to: from + wide }
      : { from: from - wide, to: from };
    from = isLeft ? span.to : span.from;
    return span;
  });
  const { side } = run;
  const isReached = ({ from: a, to: b }: (typeof spans)[number]): boolean => {
    const at = (a + b) / 2;
    const stand = { side, from: at - 0.3, to: at + 0.3 };
    return isClear(footprint(stand, deep + BEFORE.stalls), taken);
  };
  const reached = spans.flatMap((span, i) => (isReached(span) ? [i] : []));
  const pinnedAt = chosen(reached, draw.pinned) ?? 0;
  const stalls = spans.map((span, i): Stall => {
    const own = stall.at({ i });
    const isShut = i === pinnedAt || own.shut < 0.25;
    return {
      side,
      ...span,
      vary: varying(own.look),
      door: {
        // Hard by a partition, so that a roomy one's is no wider than any.
        at:
          hinge === 'left'
            ? Math.min((span.from + span.to) / 2, span.from + STALL.most / 2)
            : Math.max((span.from + span.to) / 2, span.to - STALL.most / 2),
        angle: isShut ? 0 : lerp(0.12, 1.45, own.angle),
        hinge,
      },
    };
  });
  const pinned = stalls[pinnedAt];
  if (pinned === undefined) throw new Error('A bank lost its pinned stall');
  return {
    side,
    from: isLeft ? run.from : run.to - whole,
    to: isLeft ? run.from + whole : run.to,
    deep,
    stalls,
    pinned,
    vary: varying(draw.look),
  };
}

/** A row of a fixture each `each` metres wide within `run`, as many as `share` of what fits, `along` it as far as there is room. */
function rowIn(
  run: Run,
  each: number,
  { fewest, many }: { fewest: number; many: number },
  { share, along, vary }: { share: number; along: number; vary: Vary },
): Row {
  const most = clamp(Math.floor(lengthOf(run) / each), 1, many);
  const least = Math.min(fewest, most);
  const count = least + Math.floor(share * (most - least + 1));
  const from = run.from + along * (lengthOf(run) - count * each);
  return { side: run.side, from, to: from + count * each, count, vary };
}

const longest = (runs: readonly Run[]): Run | undefined =>
  runs.toSorted((a, b) => lengthOf(b) - lengthOf(a))[0];

/** Where in the room, in metres, the middle of `run` is. */
function middleOf(run: Run): readonly [number, number] {
  const { least, most } = footprint(run, 0.1);
  return [
    ((least[0] + most[0]) / 2) * ROOM_METRES,
    ((least[2] + most[2]) / 2) * ROOM_METRES,
  ];
}

/** Where on the walls `wide` metres are free, nearest to `beside`. */
function nearestTo(
  beside: Run,
  wide: number,
  taken: readonly Bounds[],
): (OnSide & { at: number }) | undefined {
  const [u, v] = middleOf(beside);
  return SIDES.flatMap((side) =>
    offCorners(freeRuns(side, DEEP.hung, taken), wide).flatMap((run) => [
      { side, from: run.from, to: run.from + wide },
      { side, from: run.to - wide, to: run.to },
    ]),
  )
    .map((run) => {
      const [x, z] = middleOf(run);
      return {
        side: run.side,
        at: (run.from + run.to) / 2,
        away: Math.hypot(x - u, z - v),
      };
    })
    .toSorted((a, b) => a.away - b.away)[0];
}

/** Tries of a spot on the open floor before the room goes without what would stand there. */
const TRIES = 8;

/** Where on the floor something `reach` metres about its middle stands clear of `taken`. */
function looseIn(
  { look, spot }: ReturnType<Draws['loose']['at']>,
  reach: number,
  taken: readonly Bounds[],
): Loose | null {
  for (let t = 0; t < TRIES; t += 1) {
    const { u, v } = spot.at({ t });
    const at = (share: number) =>
      lerp(ENDS.from + reach, ENDS.to - reach, share);
    const [x, z] = [at(u), at(v)];
    const box = column(
      (x - reach) / ROOM_METRES,
      (z - reach) / ROOM_METRES,
      (x + reach) / ROOM_METRES,
      (z + reach) / ROOM_METRES,
    );
    if (isClear(box, taken)) {
      return { at: [x, z], turn: look.at({ k: 0 }), vary: varying(look) };
    }
  }
  return null;
}

/**
 * How the restroom `setting` is laid out: a bank of stalls, sinks across the
 * bare floor from it, urinals now and then, and what hangs and stands about
 * them, all clear of `clearZones` and of the room's middle. The same setting
 * gives the same plan.
 */
export function restroomPlan(setting: Setting): RestroomPlan {
  const draws = rollWith(Rolls, pathHash(String(setting.grain))).restroom;
  const taken: Bounds[] = [
    ...clearZones(setting),
    column(0.5 - MIDDLE, 0.5 - MIDDLE, 0.5 + MIDDLE, 0.5 + MIDDLE),
  ];
  const bank = bankOf(setting, draws, taken);
  taken.push(footprint(bank, bank.deep + BEFORE.stalls));

  const sinkRuns = SIDES.flatMap((side) =>
    offCorners(freeRuns(side, DEEP.sinks, taken), 0.8),
  );
  const longs = sinkRuns.filter((run) => lengthOf(run) >= 1.6);
  const sinkRun = chosen(longs, draws.sinks.side) ?? longest(sinkRuns);
  if (sinkRun === undefined) throw new Error('No wall for a restroom’s sinks');
  const sinks = rowIn(
    sinkRun,
    0.78,
    { fewest: 2, many: 4 },
    {
      share: draws.sinks.count,
      along: draws.sinks.along,
      vary: varying(draws.sinks.look),
    },
  );
  taken.push(footprint(sinks, DEEP.sinks + BEFORE.sinks));

  const urinalRun = longest(
    SIDES.flatMap((side) =>
      offCorners(freeRuns(side, DEEP.urinals, taken), 1.5),
    ),
  );
  const urinals =
    urinalRun === undefined || draws.urinals.here > 0.6
      ? null
      : rowIn(
          urinalRun,
          0.72,
          { fewest: 2, many: 4 },
          {
            share: draws.urinals.count,
            along: 0.5,
            vary: varying(draws.urinals.look),
          },
        );
  if (urinals !== null) taken.push(footprint(urinals, DEEP.urinals));

  const hung = HUNG.flatMap(({ as, share, wide }): Fitted[] => {
    const { here, look } = draws.hung.at(as);
    const spot = here < share ? nearestTo(sinks, wide, taken) : undefined;
    if (spot === undefined) return [];
    const { side, at } = spot;
    const run = { side, from: at - wide / 2, to: at + wide / 2 };
    taken.push(footprint(run, DEEP.hung));
    return [{ as, side, at, vary: varying(look) }];
  });

  const mopped = draws.loose.at('mop');
  const mopSpot = mopped.here < 0.22 ? nearestTo(bank, 0.5, taken) : undefined;
  if (mopSpot !== undefined) {
    const { side, at } = mopSpot;
    taken.push(footprint({ side, from: at - 0.25, to: at + 0.25 }, 0.45));
  }

  const signed = draws.loose.at('wet-floor-sign');
  const piped = draws.loose.at('pipes');
  return {
    bank,
    sinks,
    urinals,
    hung,
    pipes: piped.here < 0.6 ? { vary: varying(piped.look) } : null,
    mop:
      mopSpot === undefined
        ? null
        : {
            side: mopSpot.side,
            at: mopSpot.at,
            vary: varying(mopped.look),
          },
    sign: signed.here < 0.3 ? looseIn(signed, 0.3, taken) : null,
  };
}
