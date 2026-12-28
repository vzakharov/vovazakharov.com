import type { Point } from '@/scene/shared/lib/plane';

import { type Step, STEPS } from '@/cube/entities/world';

import { type Box, LIT_SHARE } from './lit';
import { lesserOf, type Shown, type Way, type WithTrod } from './shown';

/** Where light goes out: a point where it is still `whole` and the nearest where it is `gone`, and whether it goes out all round that one, rather than along the line. */
type Dimming = Box & Record<'whole' | 'gone', Point> & { isRound: boolean };

/** The light that goes out along one dark edge, however many rooms long, and where. */
export type Fade = {
  lit: ReadonlyArray<WithTrod & Box>;
  dimmed: readonly Dimming[];
};

/** Where a room's light starts to go out and where it is gone, as shares of its side from its middle. */
const WHOLE = LIT_SHARE / 2;
const GONE = 1 / 2;

/** The pixels cut past what is lit, or its smoothed rim would be left. */
const RIM = 1;

/**
 * How a dark edge ends past the middle of its last room: how far along, in
 * shares of a room's side, it is `lit` and goes out, and the pixels more it is
 * cut there.
 */
const ENDS = {
  /** Short of what shuts the room there. */
  shut: { lit: WHOLE, cut: WHOLE, rim: RIM },
  /** At the corner of its room, dark on the next side too: the two edges cut it both. */
  round: { lit: GONE, cut: GONE, rim: RIM },
  /** Against the light of a way that turns off in the next room. */
  turned: { lit: 1 - WHOLE, cut: 1 - WHOLE, rim: 0 },
  /** In the crook of such a way that is dark on this side too, which goes out round its corner. */
  crook: { lit: 1 - WHOLE, cut: GONE, rim: 0 },
} as const;
type End = WithTrod & { ends: keyof typeof ENDS };

const [EAST, SOUTH, WEST, NORTH] = STEPS;

const backOf = ([dx, dy]: Step): Step =>
  dx === 0 ? (dy > 0 ? NORTH : SOUTH) : dx > 0 ? WEST : EAST;

const wayOn = ({ ways }: Shown, [dx, dy]: Step): Way | undefined =>
  ways.find(({ step: [x, y] }) => x === dx && y === dy);

const isDark = (room: Shown, step: Step): boolean =>
  wayOn(room, step)?.passing === 'unlooked';

/** Finds the room beside another on a step, where nothing stands between them. */
type OpenTo = (room: Shown, step: Step) => Shown | undefined;

function openAmong(shown: readonly Shown[]): OpenTo {
  const rooms = new Map(shown.map((room) => [room.key, room]));
  return (room, step) => {
    const way = wayOn(room, step);
    const isOpen = way?.passing === 'open' && way.drawn === null;
    return isOpen ? rooms.get(way.next) : undefined;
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
    ends: isDark(beyond, backOf(on)) ? 'crook' : 'turned',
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

/** The light of the rooms `shown` that goes out towards the edges nobody has looked at: of rooms in a row, open to each other, together. */
export function* fadesIn(shown: readonly Shown[]): Generator<Fade> {
  const openTo = openAmong(shown);
  for (const first of shown) {
    for (const { step } of first.ways) {
      if (!isDark(first, step)) continue;
      const on = step[0] === 0 ? EAST : SOUTH;
      const back = backOf(on);
      const before = openTo(first, back);
      if (before !== undefined && isDark(before, step)) continue;
      const run = runOf(openTo, first, step, on);
      const start = endOf(openTo, first, step, back);
      const end = endOf(openTo, run.at(-1) ?? first, step, on);
      yield fadeOf(first.at, run, step, start, end);
    }
  }
}

function fadeOf(
  { left, top, side }: Shown['at'],
  run: readonly Shown[],
  [dx, dy]: Step,
  start: End,
  end: End,
): Fade {
  /** The point `out` pixels from the first room's middle towards the edge, and `along` it. */
  const at = (out: number, along: number): Point => ({
    x: left + side / 2 + (dx === 0 ? along : dx * out),
    y: top + side / 2 + (dy === 0 ? along : dy * out),
  });
  const between = (outs: readonly number[], alongs: readonly number[]): Box => {
    const corners = outs.map((out, i) => at(out, alongs[i] ?? 0));
    const [xs, ys] = [corners.map(({ x }) => x), corners.map(({ y }) => y)];
    const [least, most] = [Math.min(...xs), Math.max(...xs)];
    const [highest, lowest] = [Math.min(...ys), Math.max(...ys)];
    return {
      left: least,
      top: highest,
      width: most - least,
      height: lowest - highest,
    };
  };
  const [whole, gone] = [WHOLE * side, GONE * side];
  const last = (run.length - 1) * side;
  const [first, final] = [ENDS[start.ends], ENDS[end.ends]];
  const lit = ({ trod }: WithTrod, from: number, to: number) => ({
    trod,
    ...between([0, gone], [from, to]),
  });
  const dimmed: Dimming[] = [
    {
      ...between(
        [whole, gone + RIM],
        [-first.cut * side - first.rim, last + final.cut * side + final.rim],
      ),
      whole: at(whole, 0),
      gone: at(gone, 0),
      isRound: false,
    },
  ];
  // Two dark edges meet in a crook, and the one down the map tells of it.
  if (dy === 0) {
    const crook = (isIn: boolean, along: number, way: number) => {
      if (!isIn) return;
      const [near, far] = [along + way * gone, along + way * (side - whole)];
      dimmed.push({
        ...between([whole, gone], [near, far]),
        whole: at(whole, near),
        gone: at(gone, near),
        isRound: true,
      });
    };
    crook(start.ends === 'crook', 0, -1);
    crook(end.ends === 'crook', last, 1);
  }
  return {
    lit: [
      lit(start, -first.lit * side, 0),
      ...run.map((room, i) => lit(room, i * side - whole, i * side + whole)),
      ...run
        .slice(1)
        .map((room, i) =>
          lit(
            { trod: lesserOf(run[i]?.trod ?? room.trod, room.trod) },
            i * side,
            (i + 1) * side,
          ),
        ),
      lit(end, last, last + final.lit * side),
    ],
    dimmed,
  };
}
