import {
  plus,
  type Quad,
  type Room,
  times,
  type Vec3,
} from '@/cube/entities/world';

import type { View } from '../../body';

/** How many times a second a flame is cut anew: it steps, as if by hand, and never flows. */
const CUTS_A_SECOND = 9;

/** One cut of a flame, in its heights: how far its tip and its belly lean, and how tall and wide it is. */
type Cut = { tip: number; belly: number; tall: number; wide: number };

const CUTS: readonly [Cut, ...Cut[]] = [
  { tip: 0.02, belly: 0, tall: 1, wide: 0.25 },
  { tip: -0.16, belly: 0.05, tall: 0.88, wide: 0.29 },
  { tip: 0.1, belly: -0.05, tall: 1.12, wide: 0.22 },
  { tip: 0.22, belly: 0.02, tall: 0.94, wide: 0.27 },
  { tip: -0.06, belly: 0.03, tall: 1.06, wide: 0.24 },
];

/** The papers a flame is cut from, back to front, each a share of the whole. */
const PAPERS = [
  { paint: 0xd8_2c_08, size: 1 },
  { paint: 0xff_8a_10, size: 0.72 },
  { paint: 0xff_e0_70, size: 0.42 },
] as const;

const SMOKE = 0x8c_8c_90;

/** Seconds a dead match smokes for. */
const SMOKES = 1.1;

/** What faces the eye of `view`, in `room`. */
type Seen = { view: View; room: Room };

/** A four-cornered piece of paper facing the eye, its corners rightward and upward of `at`. */
function cutOut(
  at: Vec3,
  corners: ReadonlyArray<readonly [number, number]>,
  { view: { right, up, ahead }, room }: Seen,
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
  const cut = CUTS[Math.floor(t * CUTS_A_SECOND) % CUTS.length] ?? CUTS[0];
  return PAPERS.map(({ paint, size }, layer) => {
    const h = high * size * cut.tall;
    const w = high * size * cut.wide;
    const lean = cut.belly * h;
    return cutOut(
      plus(foot, times(seen.view.ahead, -0.03 * high * layer)),
      [
        [0, -0.06 * h],
        [lean + w, 0.36 * h],
        [cut.tip * h, h],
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

/** The sparks of a match rasping at `at`, thrown `far`, `t` seconds into its act. */
export function sparkQuads(
  at: Vec3,
  far: number,
  t: number,
  seen: Seen,
): Quad[] {
  const spray = SPRAYS[Math.floor(t * 24) % SPRAYS.length] ?? SPRAYS[0];
  const { right, up } = seen.view;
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

/** The smoke off a match `t` seconds after it went out at `foot`, a puff `high`. */
export function smokeQuads(
  foot: Vec3,
  high: number,
  t: number,
  seen: Seen,
): Quad[] {
  if (t >= SMOKES) return [];
  const step = Math.floor(t * CUTS_A_SECOND);
  return [0, 1, 2].flatMap((puff) => {
    const age = (step - puff * 2) / CUTS_A_SECOND;
    if (age < 0) return [];
    const r = high * (0.1 + 0.16 * age) * (1 - age / SMOKES);
    const side = (puff + step) % 2 === 0 ? 0.08 : -0.08;
    return [
      cutOut(
        plus(
          foot,
          plus(
            times(seen.view.right, side * high),
            times(seen.view.up, (0.15 + 1.5 * age) * high),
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
    ];
  });
}
