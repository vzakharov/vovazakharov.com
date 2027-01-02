import { ramp, smoothstep } from '@/scene/shared/lib/ease';

import { scaled as times, type Vec3 } from '@/gpu/shared/view';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import { CM } from '../../hand';
import { type Gaze, type InRoomOf, plus, type Quad } from '../../room';
import { burningAt, type MatchAt } from './match';

/**
 * How a match has burnt: it caught `caughtFor` seconds ago, out or not since, 0
 * before it does, and is `burnt` that far down, 0 to 1.
 */
export type Burnt = { caughtFor: number; burnt: number };

/** How far down a match has burnt `t` seconds after it caught, its head at once. */
export const burntAt = (t: number): number =>
  0.1 + 0.9 * ramp(t, 0, MATCH_BURNS_FOR);

/** How many times a second a flame is cut anew: it steps, as if by hand, and never flows. */
const CUTS_A_SECOND = 9;

/** One cut of a flame, in its heights: how far its tip and its belly lean, and how tall and wide it is. */
type Cut = {
  tipLean: number;
  bellyLean: number;
  tallBy: number;
  spreads: number;
};

const CUTS: readonly [Cut, ...Cut[]] = [
  { tipLean: 0.02, bellyLean: 0, tallBy: 1, spreads: 0.25 },
  { tipLean: -0.16, bellyLean: 0.05, tallBy: 0.88, spreads: 0.29 },
  { tipLean: 0.1, bellyLean: -0.05, tallBy: 1.12, spreads: 0.22 },
  { tipLean: 0.22, bellyLean: 0.02, tallBy: 0.94, spreads: 0.27 },
  { tipLean: -0.06, bellyLean: 0.03, tallBy: 1.06, spreads: 0.24 },
];

/** The papers a flame is cut from, back to front, each a share of the whole. */
const PAPERS = [
  { paint: 0xd8_2c_08, size: 1 },
  { paint: 0xff_8a_10, size: 0.72 },
  { paint: 0xff_e0_70, size: 0.42 },
] as const;

const SMOKE = 0x8c_8c_90;

/** Seconds a puff of a dead match's smoke hangs. */
export const SMOKE_HANGS = 1.1;

/** How many cuts there are from one puff of smoke to the next. */
const PUFF_EVERY = 2;

/** How high a match burns, in centimetres, how much higher as it flares, and how much of that is left at the last. */
const FLAME = { high: 4, flare: 1.1, last: 0.6 };

/** From how far down a match gutters, 0 to 1. */
const GUTTERS_FROM = 0.77;

/** How much of itself a guttering flame ducks by, cut by cut. */
const DUCKS = [0, 0.3, 0.1, 0.4, 0.15, 0.35, 0] as const;

/** How bright a flame is, 1 for a match burning. */
export type Bright = { bright: number };

/** What rises off a match, `over` the point it burns at. */
type Rising = { over: Vec3 };

/** A flame: how high it `reaches`, in room sides, and its light. */
export type Flame = Bright & Rising & { reaches: number };

/** How high the smoke of a match in the hand puffs: as its flame did. */
export const PUFF = FLAME.high * CM;

/** A puff of smoke as it is given off: how high its `plume` stands. */
export type Puff = Rising & { plume: number };

/** What faces the eye of `facing`, in `room`. */
type Seen = InRoomOf & { facing: Gaze };

/** A four-cornered piece of paper facing the eye, its corners rightward and upward of `at`. */
function cutOut(
  at: Vec3,
  corners: ReadonlyArray<readonly [number, number]>,
  { facing: { right, up, ahead }, room }: Seen,
  paint: number,
  surface: Quad['surface'],
): Quad {
  const on = (i: number): Vec3 => {
    const [x, y] = corners[i] ?? [0, 0];
    return plus(at, plus(times(right, x), times(up, y)));
  };
  return {
    corners: [on(0), on(1), on(2), on(3)],
    normal: times(ahead, -1),
    room,
    surface,
    paint,
  };
}

/** The cut of a flame `t` seconds after it caught. */
const cutAt = (t: number): Cut =>
  CUTS[Math.floor(t * CUTS_A_SECOND) % CUTS.length] ?? CUTS[0];

/**
 * The flame of the match `at` some place, that caught `t` seconds ago and is
 * `burnt` of the way down, in the hand of a body at `scale`: it flares, burns,
 * and at the last gutters low. Its light steps as it does.
 */
export function flameOf(
  at: MatchAt,
  { caughtFor: t, burnt }: Burnt,
  scale: number,
): Flame {
  const flaring =
    FLAME.flare * (smoothstep(0, 0.08, t) - smoothstep(0.2, 0.5, t));
  const ending = smoothstep(GUTTERS_FROM, 1, burnt);
  const duck = DUCKS[Math.floor(t * CUTS_A_SECOND) % DUCKS.length] ?? 0;
  const share =
    (1 + flaring) * (1 - (1 - FLAME.last) * ending) * (1 - duck * ending);
  return {
    over: burningAt(at, scale, burnt),
    reaches: FLAME.high * CM * share * scale,
    bright: (0.4 + 0.6 * cutAt(t).tallBy) * share,
  };
}

/**
 * A match's flame `high`, in the frame's own length, its foot at `foot`, as it
 * is `t` seconds after it caught: three papers, one before another.
 */
export function flameQuads(
  foot: Vec3,
  high: number,
  t: number,
  seen: Seen,
): Quad[] {
  const cut = cutAt(t);
  return PAPERS.map(({ paint, size }, layer) => {
    const h = high * size * cut.tallBy;
    const w = high * size * cut.spreads;
    const lean = cut.bellyLean * h;
    return cutOut(
      plus(foot, times(seen.facing.ahead, -0.03 * high * layer)),
      [
        [0, -0.06 * h],
        [lean + w, 0.36 * h],
        [cut.tipLean * h, h],
        [lean - w, 0.3 * h],
      ],
      seen,
      paint,
      'flame',
    );
  });
}

/** Where a rasping match throws its sparks, by step, in shares of the spray. */
const SPRAYS = [
  [
    [0.9, 0.3],
    [0.35, 0.95],
    [-0.4, 0.55],
  ],
  [
    [0.55, 0.7],
    [1.1, -0.2],
    [0, 0.6],
  ],
  [
    [0.2, 0.75],
    [0.8, 0.6],
    [0.7, -0.45],
  ],
] as const;

/** The sparks of a match rasping at `at`, thrown `far`, `drawn` of the way to catching. */
export function sparkQuads(
  at: Vec3,
  far: number,
  drawn: number,
  seen: Seen,
): Quad[] {
  const spray = SPRAYS[Math.floor(drawn * 12) % SPRAYS.length] ?? SPRAYS[0];
  const { right, up } = seen.facing;
  const r = far * 0.09;
  return spray.map(([x, y]) =>
    cutOut(
      plus(at, plus(times(right, x * far), times(up, y * far))),
      [
        [0, -r],
        [r, 0],
        [0, r],
        [-r, 0],
      ],
      seen,
      PAPERS[2].paint,
      'flame',
    ),
  );
}

/**
 * The smoke off a match that has smoked for `t` seconds, each puff left behind
 * where the match was when it gave it off: `puffAt` has the one of so many
 * seconds after the first. It gives off none past `until`.
 */
export function smokeQuads(
  puffAt: (since: number) => Puff,
  t: number,
  seen: Seen,
  until = Infinity,
): Quad[] {
  const step = Math.floor(t * CUTS_A_SECOND);
  const quads: Quad[] = [];
  for (let born = 0; born <= step; born += PUFF_EVERY) {
    const age = (step - born) / CUTS_A_SECOND;
    const since = born / CUTS_A_SECOND;
    if (age >= SMOKE_HANGS || since > until) continue;
    const { over, plume } = puffAt(since);
    const r = plume * (0.1 + 0.16 * age) * (1 - age / SMOKE_HANGS);
    const side = (born / PUFF_EVERY + step) % 2 === 0 ? 0.08 : -0.08;
    quads.push(
      cutOut(
        plus(
          over,
          plus(
            times(seen.facing.right, side * plume),
            times(seen.facing.up, (0.15 + 1.5 * age) * plume),
          ),
        ),
        [
          [0, -r],
          [r * 0.8, 0],
          [0, r * 1.3],
          [-r * 0.8, 0],
        ],
        seen,
        SMOKE,
        'paper',
      ),
    );
  }
  return quads;
}
