import { pick } from '@/kernel/shared/lib/collections';

import { lerp } from '@/scene/shared/lib/ease';

import {
  cross,
  minus,
  plus,
  type Quad,
  times,
  unit,
  type Vec3,
  type WithQuads,
} from '@/cube/entities/world';

import {
  type Board,
  CARD_WHITE,
  type Corners,
  type Scrap,
} from '../../drawing';
import type { Inkline, Spot, Stroke } from '../../line';
import { type Flat, type Sheet, sheetOf, spotOn } from './sheet';

/** A line of ink in the air of a room, and the way the sheet it is on faces. */
export type Inked = Flat &
  Inkline<Vec3> & {
    /** Whether only an eye the sheet faces sees it; other ink is seen from behind too, where nothing hides it. */
    isOneSided: boolean;
  };

/** What a thing is drawn in: faces lit as any others are, and ink. */
export type Drawn = WithQuads & { ink: Inked[] };

/** How thick the board is, and how far off its faces what is on them lies, in heads. */
export const CARD_THICK = 0.07;
export const CARD_CLEAR = 0.006;

/** Where on a bubble's sheet its ink lies, in heads before the board's middle. */
const WET = CARD_THICK / 2 + CARD_CLEAR;

/** The board from behind, its two outer sheets seen from the edge, the wave glued between them, and the dark behind that. */
const BROWN = 0xb9_8e_5b;
const WAVE = 0xcd_a3_6e;
const HOLLOW_BOARD = 0x4a_32_1c;

/** How far apart the board's ridges lie, in heads. They run level, so that its upright edges show the wave. */
const RIDGE = 0.085;

/** What the ridges and the fold show as from behind. */
const RIDGED = { strokeWide: RIDGE / 2, hides: 0.14 } as const;
const FOLDED = { strokeWide: 0.014, hides: 0.4 } as const;

/** Where on the way round the board somebody once folded it, from and to. */
const FOLD = [0.36, 0.7] as const;

/** Of the board's edge, in heads: how thick its outer sheets are, how far the wave swings from the middle, half of how thick it is, and how proud of the dark it stands. */
const EDGE = {
  sheet: 0.17 * CARD_THICK,
  swings: 0.27 * CARD_THICK,
  half: 0.065 * CARD_THICK,
  proud: 0.002,
} as const;

/** `stroke` on `sheet`, `forth` heads before it. */
export const inkedOn = (
  sheet: Sheet,
  { points, ...pen }: Stroke,
  { forth = WET, isOneSided = false } = {},
): Inked => ({
  ...pick(sheet, 'room', 'outward'),
  ...pen,
  points: points.map((spot) => spotOn(sheet, spot, forth)),
  strokeWide: pen.strokeWide * sheet.headWide,
  isOneSided,
});

/** `corners` cut out of `sheet` and painted, `forth` heads before it. */
export const facedOf = (
  sheet: Sheet,
  [a, b, c, d]: Corners,
  forth: number,
  paint: number,
): Quad => ({
  ...pick(sheet, 'room'),
  corners: [
    spotOn(sheet, a, forth),
    spotOn(sheet, b, forth),
    spotOn(sheet, c, forth),
    spotOn(sheet, d, forth),
  ],
  normal: sheet.outward,
  surface: 'paper',
  paint,
});

/** `quad` seen from behind, in `paint`. */
export const fromBehind = (
  { corners: [a, b, c, d], normal, ...rest }: Quad,
  paint: number,
): Quad => ({
  ...rest,
  corners: [d, c, b, a],
  normal: times(normal, -1),
  paint,
});

/** Which way through the board the wave is at height `y`: -1 at the back sheet, 1 at the front one. */
const waveAt = (y: number): number => {
  const turns = y / RIDGE - 0.25;
  return 4 * Math.abs(turns - Math.floor(turns) - 0.5) - 1;
};

/** The heights between `from` and `to` at which the wave turns, in the order they are come to. */
function turnsBetween(from: number, to: number): number[] {
  const step = RIDGE / 2;
  const [low, high] = [Math.min(from, to), Math.max(from, to)];
  const first = Math.floor(low / step - 0.5) + 1;
  const last = Math.ceil(high / step - 0.5) - 1;
  const turns = Array.from(
    { length: Math.max(0, last - first + 1) },
    (_, i) => (first + i + 0.5) * step,
  );
  return from < to ? turns : turns.toReversed();
}

/** The board's edge from `a` to `b`, clockwise round it: plain from `isAfar`, and otherwise with the wave in it. */
function edged(sheet: Sheet, a: Spot, b: Spot, isAfar: boolean): Quad[] {
  const { room, outward, headWide } = sheet;
  const along = minus(spotOn(sheet, b, 0), spotOn(sheet, a, 0));
  if (Math.hypot(...along) < 1e-4 * headWide) return [];
  const normal = unit(cross(outward, along));
  const strip = (
    [from, fromBack, fromFront]: readonly [Spot, number, number],
    [to, toBack, toFront]: readonly [Spot, number, number],
    paint: number,
    proud = 0,
  ): Quad => {
    const out = times(normal, proud * headWide);
    const put = (spot: Spot, forth: number): Vec3 =>
      plus(spotOn(sheet, spot, forth), out);
    return {
      room,
      corners: [
        put(from, fromBack),
        put(from, fromFront),
        put(to, toFront),
        put(to, toBack),
      ],
      normal,
      surface: 'paper',
      paint,
    };
  };
  const half = CARD_THICK / 2;
  const plain = (back: number, front: number, paint: number): Quad =>
    strip([a, back, front], [b, back, front], paint);
  if (isAfar) return [plain(-half, half, BROWN)];
  const inner = half - EDGE.sheet;
  const waves: Quad[] = [];
  let from = a;
  for (const y of [...turnsBetween(a[1], b[1]), null]) {
    const to: Spot =
      y === null ? b : [lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])), y];
    const [there, here] = [from, to].map(
      (spot) =>
        [
          spot,
          EDGE.swings * waveAt(spot[1]) - EDGE.half,
          EDGE.swings * waveAt(spot[1]) + EDGE.half,
        ] as const,
    );
    if (there !== undefined && here !== undefined)
      waves.push(strip(there, here, WAVE, EDGE.proud));
    from = to;
  }
  return [
    plain(-half, -inner, BROWN),
    plain(-inner, inner, HOLLOW_BOARD),
    plain(inner, half, BROWN),
    ...waves,
  ];
}

/** Every spot of `loop` beside the next one round it. */
const roundOf = (loop: readonly Spot[]): Array<readonly [Spot, Spot]> =>
  loop.map((spot, i) => [spot, loop[(i + 1) % loop.length] ?? spot] as const);

/** What the board's ridges and its fold show as from behind. */
function creasesOf(edge: readonly Spot[]): Stroke[] {
  const ys = edge.map(([, y]) => y);
  const [top, foot] = [Math.min(...ys), Math.max(...ys)];
  const first = Math.ceil(top / RIDGE);
  const rows = Array.from(
    { length: Math.max(0, Math.floor(foot / RIDGE) - first + 1) },
    (_, i) => (first + i) * RIDGE,
  );
  const ridges = rows.flatMap((y): Stroke[] => {
    const xs = roundOf(edge)
      .filter(([a, b]) => a[1] <= y !== b[1] <= y)
      .map(([a, b]) => lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])))
      .toSorted((a, b) => a - b);
    const [from, to] = [xs[0], xs.at(-1)];
    if (from === undefined || to === undefined) return [];
    return [
      {
        ...RIDGED,
        points: [
          [from, y],
          [to, y],
        ],
      },
    ];
  });
  const fold = FOLD.map((share) => edge[Math.round(share * edge.length)]);
  const [from, to] = fold;
  return from === undefined || to === undefined
    ? ridges
    : [...ridges, { ...FOLDED, points: [from, to] }];
}

/** `board` standing on `sheet`: `paint` before, cardboard behind and all round, with neither wave nor ridges where it `isAfar`. */
export function cardOf(
  sheet: Sheet,
  { edge, faces }: Board,
  isAfar: boolean,
  paint: number = CARD_WHITE,
): Drawn {
  const half = CARD_THICK / 2;
  const quads = [
    ...faces.map((face) => facedOf(sheet, face, half, paint)),
    ...faces.map((face) =>
      fromBehind(facedOf(sheet, face, -half, CARD_WHITE), BROWN),
    ),
    ...roundOf(edge).flatMap(([a, b]) => edged(sheet, a, b, isAfar)),
  ];
  const ink = isAfar
    ? []
    : creasesOf(edge).map((stroke) => inkedOn(sheet, stroke, { forth: -WET }));
  return { quads, ink };
}

/** `scrap` of the board on `sheet`, too small to have a thickness; `outline` is how thick the line round the bubble was. */
export function scrapOf(sheet: Sheet, scrap: Scrap, outline: number): Drawn {
  const torn = sheetOf(sheet, scrap);
  const { shape, rim } = scrap;
  const [first, ...rest] = shape;
  const quads: Quad[] = [];
  if (first !== undefined) {
    for (let i = 0; i + 1 < rest.length; i += 2) {
      const [b, c, d] = rest.slice(i, i + 3);
      if (b === undefined || c === undefined) break;
      // Counterclockwise as it is read, and a triangle where it runs out.
      const face = facedOf(torn, [d ?? c, c, b, first], 0, CARD_WHITE);
      quads.push(face, fromBehind(face, BROWN));
    }
  }
  const line = { points: rim, strokeWide: outline, hides: 1 };
  return {
    quads,
    ink:
      rim.length === 0
        ? []
        : [inkedOn(torn, line, { forth: CARD_CLEAR, isOneSided: true })],
  };
}
