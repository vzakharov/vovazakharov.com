import type { Centred } from '@/scene/shared/lib/plane';

import { plus, type Quad, unit, type Vec3 } from '@/cube/entities/world';

import { HER_INK } from '../config/ink';
import { type Flat, lineOf, thinned } from './pens';
import { type Bearing, headMoving } from './pose';
import { onFace } from './skull';
import {
  type Drafting,
  type Moving,
  penned,
  type Putting,
  quilted,
  type Spot,
  spotCarried,
} from './surface';

/** How thick the pen of her face is, in pixels. */
const PEN = 9;

/** An eye: its line, and the middle of it. */
type Eye = Centred<Flat> & { line: readonly Flat[] };

const middleOf = (line: readonly Flat[]): Flat => {
  const [xs, ys] = [line.map(([x]) => x), line.map(([, y]) => y)];
  return [
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...ys) + Math.max(...ys)) / 2,
  ];
};

const scrawled = (name: 'left-eye' | 'right-eye'): Eye => {
  const line = thinned(lineOf(name), 7);
  return { line, centre: middleOf(line) };
};
const LEFT_EYE = scrawled('left-eye');
const RIGHT_EYE = scrawled('right-eye');

/** `line` turned by `angle` about its middle, and as flat as `lids` have it. */
function eyed(
  { line, centre: [cx, cy] }: Eye,
  angle: number,
  lids: number,
): Flat[] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return line.map(([x, y]) => {
    const [a, b] = [x - cx, y - cy];
    return [
      cx + a * cos - b * sin,
      cy + (a * sin + b * cos) * (1 - 0.94 * lids),
    ];
  });
}

const BROWS = lineOf('brows');
/** How far across the one line of her brows is at its lowest, over the nose. */
const FROWN_AT =
  BROWS.toSorted(([, above], [, below]) => below - above)[0]?.[0] ?? 0;
const BROWS_END = 552;

/** The brows with their high end `lift` pixels higher. */
const browed = (lift: number): Flat[] =>
  BROWS.map(([x, y]) => [
    x,
    y - (lift * Math.max(0, x - FROWN_AT)) / (BROWS_END - FROWN_AT),
  ]);

const NOSE = lineOf('nose');

/** The outline of her lips from their left corner, and where they part. */
const LIPS: readonly Flat[] = [
  [427, 874],
  [433, 846],
  [448, 814],
  [468, 796],
  [488, 801],
  [512, 797],
  [540, 801],
  [564, 808],
  [567, 826],
  [550, 857],
  [522, 884],
  [490, 893],
  [455, 889],
  [427, 874],
];
const PARTING: Flat = [497, 843];
const LIPS_AGAIN = thinned(lineOf('lips'), 12);

/** Where that is in a room, as she holds herself at `place`. */
export function lipsAt(place: Putting, pose: Bearing): Vec3 {
  const { at, drawn } = onFace(PARTING, 22);
  return place(headMoving(pose)(at), drawn);
}

/** Her lips: a pout that stands off her face, or is wide open round a shout. */
function mouthed(
  drafting: Drafting,
  { gape }: Bearing,
  moving: Moving,
): Quad[] {
  const spotAt = (
    [x, y]: Flat,
    size: number,
    proud: number,
    leans = 0,
  ): Spot => {
    const [a, b] = [x - PARTING[0], y - PARTING[1]];
    const spot = onFace(
      [
        PARTING[0] + a * size * (1 - 0.16 * gape),
        PARTING[1] + b * size * (1 + 0.38 * gape) + 10 * gape,
      ],
      proud,
    );
    const off = leans / Math.hypot(a, b);
    return spotCarried(
      { ...spot, out: unit(plus(spot.out, [a * off, b * off, 0])) },
      moving,
    );
  };
  const row = (size: number, proud: number, leans = 0): Spot[] =>
    LIPS.map((point) => spotAt(point, size, proud, leans));
  const edge = row(1, 1, 1.6);
  const full = row(0.84, 16, 0.7);
  const crest = row(0.56, 22, 0.1);
  const inside = row(0.5 * gape, 22 - 12 * gape, -0.5 * gape);
  return [
    ...quilted(drafting, [edge, full, crest, inside], HER_INK.lips),
    ...(gape > 0.02
      ? quilted(drafting, [inside, row(0, 8)], HER_INK.mouth)
      : penned(
          drafting,
          LIPS_AGAIN.map((point) => spotAt(point, 0.9, 24)),
          5,
          HER_INK.lipsAgain,
        )),
  ];
}

/** Her face: one line for both brows, two eyes that are no pair, an L and a pout. */
export function face(drafting: Drafting, pose: Bearing): Quad[] {
  const moving = headMoving(pose);
  const drawn = (line: readonly Flat[], proud: number): Quad[] =>
    penned(
      drafting,
      line.map((point) => spotCarried(onFace(point, proud), moving)),
      PEN,
      HER_INK.pen,
    );
  return [
    ...drawn(browed(pose.brow), 7),
    ...drawn(eyed(LEFT_EYE, pose.spin, pose.lids), 6),
    ...drawn(eyed(RIGHT_EYE, 0, pose.lids), 6),
    ...drawn(NOSE, 9),
    ...mouthed(drafting, pose, moving),
  ];
}
