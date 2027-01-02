import { forward, minus, times, unit, type Vec3 } from '@/cube/entities/world';

import { type Coat, inPairs, type Plate, plate } from './plates';

/**
 * What a carriage's sheets are bent over: the point `u` along it and `v` up it,
 * `out` metres proud of it.
 */
export type Skin = (u: number, v: number, out: number) => Vec3;

type Flat = readonly [u: number, v: number];

/** What has its corners rounded, and to what radius. */
export type Rounded = { rounding: number };

/** A hole in a sheet. */
export type Hole = Rounded & { from: Flat; to: Flat };

/** The hole `wide` about `u`, from `low` to `high`. */
export const hole = (
  u: number,
  wide: number,
  [low, high]: readonly [number, number],
  rounding = 0.002,
): Hole => ({
  from: [u - wide / 2, low],
  to: [u + wide / 2, high],
  rounding,
});

/** The coats of a sheet from its foot up, each as far as it goes. */
export type Bands = ReadonlyArray<readonly [upTo: number, coat: Coat]>;

/** Where along it what is bent is folded. */
export type Folding = { folds?: readonly number[] };

/** What a sheet covers of its skin, and what of that it leaves. */
type Cover = Folding & {
  u: readonly [number, number];
  v: readonly [number, number];
  holes?: readonly Hole[];
  raised?: number;
  /** Whether it is seen from behind. */
  isLining?: boolean;
};

/** A skin's normal. */
const skinFacing = (skin: Skin, [u, v]: Flat): Vec3 =>
  unit(minus(skin(u, v, 1), skin(u, v, 0)));

/** In how many steps the corner of a hole is rounded, an even number. */
const ROUNDED_IN = 4;

const HOLE_CORNERS = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

/** The rounded corner of a hole `grown` all round, from its upright side to its level one. */
function arc(
  { from, to, rounding }: Hole,
  [right, up]: (typeof HOLE_CORNERS)[number],
  grown = 0,
): Flat[] {
  const round = Math.max(rounding + grown, 0.001);
  const u = (right > 0 ? to[0] : from[0]) + right * grown;
  const v = (up > 0 ? to[1] : from[1]) + up * grown;
  return Array.from({ length: ROUNDED_IN + 1 }, (_, nth) => {
    const [cos, , sin] = forward((Math.PI / 2) * (nth / ROUNDED_IN));
    return [u - right * round * (1 - cos), v - up * round * (1 - sin)];
  });
}

/** All round a hole `grown` all round, counter-clockwise, the first point again at the end: as many points however it has grown. */
function aroundHole(one: Hole, grown = 0): Flat[] {
  const [topRight, topLeft, lowLeft, lowRight] = HOLE_CORNERS.map(
    (corner, nth) => {
      const turn = arc(one, corner, grown);
      return nth % 2 === 0 ? turn : turn.toReversed();
    },
  );
  if (!topRight || !topLeft || !lowLeft || !lowRight) return [];
  // A level side is folded with what it runs along.
  const shares = one.to[0] - one.from[0] > 0.3 ? [0.25, 0.5, 0.75] : [];
  const level = (from: readonly Flat[], to: readonly Flat[]): Flat[] => {
    const [a, b] = [from.at(-1), to[0]];
    return a === undefined || b === undefined
      ? []
      : shares.map((share) => [a[0] + (b[0] - a[0]) * share, a[1]]);
  };
  return [
    ...topRight,
    ...level(topRight, topLeft),
    ...topLeft,
    ...lowLeft,
    ...level(lowLeft, lowRight),
    ...lowRight,
    ...topRight.slice(0, 1),
  ];
}

const sorted = (
  lines: readonly number[],
  [from, to]: readonly [number, number],
): number[] =>
  [
    ...new Set([from, to, ...lines.filter((at) => at > from && at < to)]),
  ].toSorted((a, b) => a - b);

const isIn = ({ from, to }: Hole, [u, v]: Flat): boolean =>
  u > from[0] && u < to[0] && v > from[1] && v < to[1];

/** A sheet of one coat, or of `bands` of them. */
export function sheet(
  skin: Skin,
  coats: Coat | Bands,
  { u, v, holes = [], folds = [], raised: out = 0, isLining = false }: Cover,
): Plate[] {
  const bands: Bands = 'part' in coats ? [[Infinity, coats]] : coats;
  const coatAt = (height: number): Coat | undefined =>
    bands.find(([upTo]) => height < upTo)?.[1];
  const side = isLining ? -1 : 1;
  const piece = (corners: readonly [Flat, Flat, Flat, Flat]): Plate[] => {
    const [a, b, c, d] = corners;
    const coat = coatAt((a[1] + c[1]) / 2);
    if (coat === undefined) return [];
    const at = (point: Flat): Vec3 => skin(...point, out);
    const way = (point: Flat): Vec3 => times(skinFacing(skin, point), side);
    return [
      plate(
        coat,
        [at(a), at(b), at(c), at(d)],
        [way(a), way(b), way(c), way(d)],
      ),
    ];
  };
  const columns = inPairs(
    sorted([...folds, ...holes.flatMap(({ from, to }) => [from[0], to[0]])], u),
  );
  const rows = inPairs(
    sorted(
      [
        ...bands.map(([upTo]) => upTo),
        ...holes.flatMap(({ from, to }) => [from[1], to[1]]),
      ],
      v,
    ),
  );
  return [
    ...columns.flatMap(([left, right]) =>
      rows.flatMap(([low, high]) => {
        const middle: Flat = [(left + right) / 2, (low + high) / 2];
        return holes.some((one) => isIn(one, middle))
          ? []
          : piece([
              [left, low],
              [right, low],
              [right, high],
              [left, high],
            ]);
      }),
    ),
    ...holes.flatMap((one) =>
      one.rounding < 0.01
        ? []
        : HOLE_CORNERS.flatMap(([right, up]) => {
            const corner: Flat = [
              right > 0 ? one.to[0] : one.from[0],
              up > 0 ? one.to[1] : one.from[1],
            ];
            const [a, b, c, d, e] = arc(one, [right, up]);
            return a && b && c && d && e
              ? [...piece([corner, a, b, c]), ...piece([corner, c, d, e])]
              : [];
          }),
    ),
  ];
}

/** What fills a hole, `out` of its skin, seen from both sides. */
export const glazed = (
  skin: Skin,
  coat: Coat,
  { from, to }: Hole,
  out: number,
  folds: readonly number[] = [],
): Plate[] => {
  const whole = { u: [from[0], to[0]], v: [from[1], to[1]], folds } as const;
  return sheet(skin, coat, { ...whole, raised: out });
};

/** The thickness of a sheet seen in its hole, from `out` of its skin to `back` of it. */
export const reveal = (
  skin: Skin,
  coat: Coat,
  one: Hole,
  [out, back]: readonly [number, number],
): Plate[] => edge(skin, coat, aroundHole(one), [out, back], -1);

/** The edge of a piece the size of a hole, seen from about it. */
export const bordered = (
  skin: Skin,
  coat: Coat,
  one: Hole,
  depths: readonly [number, number],
): Plate[] => edge(skin, coat, aroundHole(one), depths, 1);

/** The edge of what goes round along `line`, facing out of it or, by `way`, into it. */
function edge(
  skin: Skin,
  coat: Coat,
  line: readonly Flat[],
  [out, back]: readonly [number, number],
  way: 1 | -1,
): Plate[] {
  return inPairs(line).flatMap(([a, b]) => {
    const [du, dv] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(du, dv);
    if (long < 1e-6) return [];
    // Counter-clockwise round, out of it is to the right.
    const [nu, nv] = [dv / long, -du / long];
    const normal = (point: Flat): Vec3 =>
      times(
        unit(
          minus(
            skin(point[0] + nu * 1e-3, point[1] + nv * 1e-3, out),
            skin(...point, out),
          ),
        ),
        way,
      );
    const [na, nb] = [normal(a), normal(b)];
    return [
      plate(
        coat,
        [skin(...a, back), skin(...b, back), skin(...b, out), skin(...a, out)],
        [na, nb, nb, na],
      ),
    ];
  });
}

/** A rim round a hole, `wide` from its edge out and a little over it, `proud` of the skin, and by `back` of it where it is a lining's. */
export function rim(
  skin: Skin,
  coat: Coat,
  one: Hole,
  { wide = 0.025, over = 0.012, proud = 0.008 } = {},
): Plate[] {
  const [out, into] = [aroundHole(one, wide), aroundHole(one, -over)];
  const face = inPairs(out).flatMap(([a, b], nth) => {
    const [d, c] = [into[nth], into[nth + 1]];
    if (c === undefined || d === undefined) return [];
    const [na, nb] = [skinFacing(skin, a), skinFacing(skin, b)];
    const at = (point: Flat): Vec3 => skin(...point, proud);
    return [plate(coat, [at(a), at(b), at(c), at(d)], [na, nb, nb, na])];
  });
  return [
    ...face,
    ...edge(skin, coat, out, [proud, 0], 1),
    ...edge(skin, coat, into, [proud, -0.03], -1),
  ];
}
