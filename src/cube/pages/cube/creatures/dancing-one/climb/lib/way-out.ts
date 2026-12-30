import {
  clamp01,
  lerp,
  ramp,
  smooth,
  smoothstep,
} from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';
import type { Outing } from '@/cube/features/creatures';
import type { WithBeats } from '@/cube/widgets/jukebox';

import { fromSheet, type OverPan, PAPER_PIXEL } from '../../../scene';
import {
  type BodyPart,
  type FeetPart,
  type Grown,
  type Held,
  type Mark,
  SHEET_FOOT,
} from '../../figure';
import type { Both } from '../../round';

/** The sheet's middle, in its pixels. */
const SHEET_MIDDLE = { across: 560, down: SHEET_FOOT / 2 };

/** How far off its wall what has just left the paper is, in room sides. */
export const PEELED = 0.004;

/** When each line of the drawing is on them, by what that line is of. */
export const OUT_AT = {
  'right-shoe': 3,
  'left-shoe': 5.5,
  legs: 8,
  'left-leg': 17,
  hips: 17,
  'right-leg': 20,
  'left-sleeve': 23.5,
  'right-sleeve': 25.5,
  head: 28,
} as const satisfies Record<BodyPart | FeetPart, number>;

/** When the feet are down on the pan, down on the floor, out of the stall, and where they are to be, and when they have turned to see it follow. */
export const FEET_BY = {
  pan: 10,
  floor: 15,
  out: 18.2,
  there: 20.4,
  turned: 21.6,
};
/** When the big one is loose, down on the pan, down on the floor, and where it is to be, and until when it stands as it was drawn. */
export const BODY_BY = {
  loose: 28.6,
  pan: 30.5,
  floor: 35,
  there: 43,
  drawn: 44.8,
};
/** Seconds a leap takes. */
export const LEAP = 0.9;

/** How big either is so far out of the wall, in room sides, a stall being made for neither. */
const GROWS: Both<ReadonlyArray<readonly [out: number, size: number]>> = {
  body: [
    [0.095, 0.3],
    [0.2, 0.36],
    [0.3, 0.48],
    [0.39, 0.66],
    [0.488, 1],
  ],
  feet: [
    [0.095, 0.36],
    [0.2, 0.5],
    [0.34, 0.72],
    [0.43, 1],
  ],
};

export function sizeAt(which: keyof typeof GROWS, out: number): number {
  const sizes = GROWS[which];
  const next = Math.max(
    1,
    sizes.findIndex(([at]) => at >= out),
  );
  const [a, b] = [sizes[next - 1], sizes[next]];
  if (a === undefined || b === undefined || out > b[0]) return 1;
  return lerp(a[1], b[1], ramp(out, a[0], b[0]));
}

/** How far out of the wall either lands on the floor of the stall, clear of the pan. */
export const LANDS = 0.24;

/** An instant of a night on which they are climbing, by what beats of their music, and where they come out of and to. */
export type Climb = Outing & OverPan & WithBeats & { home: Both<Mark> };

/** The second of the night that is `t` seconds into a climb, and the other way round. */
export const whenIn = ({ sinceDusk, untilDawn }: Climb, t: number): number =>
  untilDawn < sinceDusk ? sinceDusk + untilDawn - t : t;

/** The second of a climb nearest to `t` that a beat falls on, for what is heard to land. */
function hitAt(climb: Climb, t: number): number {
  const { at, of } = climb.beats;
  return whenIn(climb, of(Math.round(at(whenIn(climb, t)))));
}

/** When whatever lands in a climb does, on the beat. */
export const hitsOf = (climb: Climb) => ({
  feetOnPan: hitAt(climb, FEET_BY.pan),
  feetOnFloor: hitAt(climb, FEET_BY.floor),
  bodyOnPan: hitAt(climb, BODY_BY.pan),
  bodyOnFloor: hitAt(climb, BODY_BY.floor),
});
export type Hits = ReturnType<typeof hitsOf>;

/** How far into a climb it is by a clock that hurries and holds back within each beat, so that whatever goes by it goes in time. */
export function inTime(climb: Climb): number {
  const { beats, climbedFor: t } = climb;
  const beat = beats.at(whenIn(climb, t));
  const nth = Math.floor(beat);
  const eased = nth + lerp(beat - nth, smooth(beat - nth), 0.8);
  return whenIn(climb, beats.of(eased));
}

/** A point of the drawing, in its pixels. */
type Drawn = readonly [across: number, down: number];

/** A place on the sheet, `down` it and `across` in its pixels, so far `out` of it. */
export const onSheet = (
  { spot: { hungAt } }: Climb,
  [across, down]: Drawn,
  out: number,
): Vec3 => [
  out,
  hungAt + (SHEET_MIDDLE.down - down) * PAPER_PIXEL,
  (SHEET_MIDDLE.across - across) * PAPER_PIXEL,
];

/** Where either stands on the pan, as `offSheet` has it. */
export const perchOn = ({ spot, pan }: Climb): Vec3 => {
  const [, right] = fromSheet(spot, pan.at);
  return [pan.offWall, pan.highUp, right];
};

/** The share of a leap that lands at `lands` done by `t`. */
export const leaping = (t: number, lands: number): number =>
  clamp01((t - lands) / LEAP + 1);

/** One of them at an instant of a climb: how it holds itself, and how much of it there is. */
export type Out<Figure, Part> = Held<Figure> & {
  grown: Grown<Figure, Part>;
};

/** Seconds a line takes to catch up with those that left the paper before it. */
const CATCHES_UP = 1.1;

/** How much of its way off the paper what leaves that at `from` has come by `t`. */
export const comeOff = (t: number, from: number): number =>
  smoothstep(from, from + CATCHES_UP, t);
