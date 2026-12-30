import type { Point, Square } from '@/scene/shared/lib/plane';

import { type Step, STEPS } from '@/cube/entities/world';

import { LIT_TO, litWithin, reach } from './lit';
import type { Box, LitShape } from './lit-shape';
import { lesserOf, type Shown, type Way, type WithTrod } from './shown';

/** Where light goes out: a point where it is still `whole` and the nearest where it is `gone`, and whether it goes out all round that one, rather than along the line. */
export type Dimming = Box &
  Record<'whole' | 'gone', Point> & { isRound: boolean };

/** The light that goes out along one dark edge, a line of sides that are each `isDark`, and where. */
export type Fade = {
  lit: ReadonlyArray<WithTrod & LitShape>;
  dimmed: readonly Dimming[];
};

/** Where a room's light starts to go out and where it is gone, as shares of its side from its middle. */
const WHOLE = LIT_TO;
const GONE = 1 / 2;

/** The pixels cut past what is lit, or its smoothed rim would be left. */
const RIM = 1;

/**
 * How a dark edge ends: how far on from the middle of its last room light is
 * `lit` and is `cut`, in shares of a room's side, and the pixels more it is cut.
 */
const ENDS = {
  /** Short of what shuts the room there. */
  shut: { lit: WHOLE, cut: WHOLE, rim: RIM },
  /** At the corner of its room, which is dark on the next side too: both edges cut it. */
  round: { lit: GONE, cut: GONE, rim: RIM },
  /** Against the light of a way that turns off in the next room. */
  turned: { lit: 1 - WHOLE, cut: 1 - WHOLE, rim: 0 },
  /** In the crook of such a way, dark on both sides of it: the light goes out round its corner. */
  crook: { lit: 1 - WHOLE, cut: GONE, rim: 0 },
} as const;
type End = WithTrod & { ends: keyof typeof ENDS };

const [EAST, SOUTH, WEST, NORTH] = STEPS;

export const stepBack = ([dx, dy]: Step): Step =>
  dx === 0 ? (dy > 0 ? NORTH : SOUTH) : dx > 0 ? WEST : EAST;

const wayOn = ({ ways }: Shown, [dx, dy]: Step): Way | undefined =>
  ways.find(({ step: [x, y] }) => x === dx && y === dy);

/** Whether a side looked at has nothing standing at it, not even an open door. */
const isOpenWide = ({ passing, drawn }: Way): boolean =>
  passing === 'open' && drawn === null;

/**
 * Whether the map knows nothing past the side of `room` on `step`: nobody has
 * looked at it, or it opens on a room the map does not have, as it may where an
 * earlier maze had a wall.
 */
export function isDark(room: Shown, step: Step): boolean {
  const way = wayOn(room, step);
  if (way === undefined) return false;
  return way.passing === 'unlooked' || (isOpenWide(way) && way.beyond === null);
}

/** Finds the room beside another on a step, where nothing stands between them. */
export type OpenTo = (room: Shown, step: Step) => Shown | undefined;

export function openAmong(shown: readonly Shown[]): OpenTo {
  const rooms = new Map(shown.map((room) => [room.key, room]));
  return (room, step) => {
    const way = wayOn(room, step);
    return way !== undefined && isOpenWide(way)
      ? rooms.get(way.next)
      : undefined;
  };
}

/** How the dark edge of `room` on `step` ends on the way `on` along it, and how well the light there is known. */
function endOf(openTo: OpenTo, room: Shown, step: Step, on: Step): End {
  const { trod } = room;
  if (isDark(room, on)) return { ends: 'round', trod };
  const beside = openTo(room, on);
  if (beside === undefined) return { ends: 'shut', trod };
  const beyond = openTo(beside, step);
  if (beyond === undefined) return { ends: 'shut', trod };
  return {
    ends: isDark(beyond, stepBack(on)) ? 'crook' : 'turned',
    trod: lesserOf(lesserOf(trod, beside.trod), beyond.trod),
  };
}

/** The rooms from `first` on along its dark edge on `step`, each open to the next and dark there too. */
function runOf(openTo: OpenTo, first: Shown, step: Step, on: Step): Shown[] {
  const run: Shown[] = [];
  let room: Shown | undefined = first;
  while (room !== undefined && isDark(room, step)) {
    run.push(room);
    room = openTo(room, on);
  }
  return run;
}

/** Where the light of the rooms `shown` goes out when only the paths through them are lit: along the dark edge of a row of rooms open to each other, all together. */
export function* fadesIn(shown: readonly Shown[]): Generator<Fade> {
  const openTo = openAmong(shown);
  for (const first of shown) {
    for (const { step } of first.ways) {
      if (!isDark(first, step)) continue;
      const on = step[0] === 0 ? EAST : SOUTH;
      const back = stepBack(on);
      const before = openTo(first, back);
      if (before !== undefined && isDark(before, step)) continue;
      const run = runOf(openTo, first, step, on);
      const start = endOf(openTo, first, step, back);
      const end = endOf(openTo, run.at(-1) ?? first, step, on);
      yield fadeOf(first.at, run, step, start, end);
    }
  }
}

/** A stretch along a room's edge, off its middle, in shares of its side. */
type Along = readonly [near: number, far: number];

/** What lies `out` from the middle of `square` on `step`, over the stretch `along` that edge. */
function over(
  square: Square,
  step: Step,
  out: readonly [from: number, to: number],
  along: Along,
): Box {
  const [from, to] = [Math.min(...along), Math.max(...along)];
  const across = { from: 1 / 2 + from, to: 1 / 2 + to };
  return reach(square, step, out, { across });
}

/**
 * The light of `square` going out towards its edge on `step`, over the stretch
 * `along` that edge: all round its near end where it `isRound`. It is cut `past`
 * the edge, by a share of the side.
 */
export function dimmingOf(
  square: Square,
  step: Step,
  along: Along,
  { isRound = false, past = 0 } = {},
): Dimming {
  const { left, top, side } = square;
  const [dx, dy] = step;
  const aside = isRound ? along[0] : 0;
  const at = (out: number): Point => ({
    x: left + side * (1 / 2 + (dx === 0 ? aside : dx * out)),
    y: top + side * (1 / 2 + (dy === 0 ? aside : dy * out)),
  });
  return {
    ...over(square, step, [WHOLE, GONE + past], along),
    whole: at(WHOLE),
    gone: at(GONE),
    isRound,
  };
}

function fadeOf(
  square: Square,
  run: readonly Shown[],
  step: Step,
  start: End,
  end: End,
): Fade {
  const rim = (pixels: number) => pixels / square.side;
  const last = run.length - 1;
  const [first, final] = [ENDS[start.ends], ENDS[end.ends]];
  /** Light over a stretch of the edge, no nearer the slanted walls of the room `by` it than that room's own. */
  const lit = ({ trod }: WithTrod, from: number, to: number, by?: Shown) => ({
    trod,
    ...over(square, step, [0, GONE], [from, to]),
    within: by === undefined ? [] : litWithin(by),
  });
  const cut = [
    -first.cut - rim(first.rim),
    last + final.cut + rim(final.rim),
  ] as const;
  const dimmed = [dimmingOf(square, step, cut, { past: rim(RIM) })];
  // Two dark edges meet in a crook; only the one down the map cuts it, or it would be cut twice.
  if (step[1] === 0) {
    const crook = (isIn: boolean, along: number, way: number) => {
      if (!isIn) return;
      const turn = [along + way * GONE, along + way * (1 - WHOLE)] as const;
      dimmed.push(dimmingOf(square, step, turn, { isRound: true }));
    };
    crook(start.ends === 'crook', 0, -1);
    crook(end.ends === 'crook', last, 1);
  }
  return {
    lit: [
      lit(start, -first.lit, 0, run[0]),
      ...run.map((room, i) => lit(room, i - WHOLE, i + WHOLE, room)),
      ...run
        .slice(1)
        .map((room, i) =>
          lit(
            { trod: lesserOf(run[i]?.trod ?? room.trod, room.trod) },
            i,
            i + 1,
          ),
        ),
      lit(end, last, last + final.lit, run[last]),
    ],
    dimmed,
  };
}
