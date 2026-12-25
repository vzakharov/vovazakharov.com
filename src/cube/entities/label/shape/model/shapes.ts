import type { Patch, Spot } from '@/cube/shared/matchbox-label';

/** Something printed in one ink: convex patches, which may lie over each other. */
export type Shape = readonly Patch[];

export const HALF_TURN = Math.PI;

/** `count` shapes as one, each by its number. */
export const counted = (count: number, each: (i: number) => Shape): Shape =>
  Array.from({ length: count }, (_, i) => each(i)).flat();

/** The place `r` from `middle` at `angle`, counter-clockwise from along the box. */
export const polar = (
  r: number,
  angle: number,
  [x, y]: Spot = [0, 0],
): Spot => [x + r * Math.cos(angle), y + r * Math.sin(angle)];

export const rect = ([x0, y0]: Spot, [x1, y1]: Spot): Shape => [
  [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ],
];

/** A regular polygon, one of its `corners` right over its middle. */
export const ngon = (middle: Spot, r: number, corners: number): Shape => [
  Array.from({ length: corners }, (_, i) =>
    polar(r, HALF_TURN / 2 + (2 * i * HALF_TURN) / corners, middle),
  ),
];

export const disc = (middle: Spot, r: number): Shape =>
  ngon(middle, r, r > 0.3 ? 32 : r > 0.1 ? 16 : 10);

/** A stroke `wide` across from `a` to `b`, square at its ends. */
export function stroke([x0, y0]: Spot, [x1, y1]: Spot, wide: number): Shape {
  const half = wide / 2 / Math.hypot(x1 - x0, y1 - y0);
  const [p, q] = [(y1 - y0) * half, (x0 - x1) * half];
  return [
    [
      [x0 + p, y0 + q],
      [x1 + p, y1 + q],
      [x1 - p, y1 - q],
      [x0 - p, y0 - q],
    ],
  ];
}

/** A band `wide` across round `middle`, its own middle at `r`, over the angles from `from` to `to`. */
export function band(
  middle: Spot,
  r: number,
  wide: number,
  from = 0,
  to = 2 * HALF_TURN,
): Shape {
  const steps = Math.max(3, Math.ceil(((to - from) / HALF_TURN) * 16));
  const [inner, outer] = [r - wide / 2, r + wide / 2];
  const at = (step: number) => from + ((to - from) * step) / steps;
  return counted(steps, (i) => [
    [
      polar(inner, at(i), middle),
      polar(outer, at(i), middle),
      polar(outer, at(i + 1), middle),
      polar(inner, at(i + 1), middle),
    ],
  ]);
}

/** How many edges each side of a lens has. */
const LENS_STEPS = 10;

/** A lens from `a` to `b`, bulging `fat` to each side of the way between them. */
export function lens([x0, y0]: Spot, [x1, y1]: Spot, fat: number): Shape {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = Math.hypot(dx, dy);
  const at = (t: number, side: 1 | -1): Spot => {
    const out = (side * fat * 4 * t * (1 - t)) / long;
    return [x0 + dx * t + dy * out, y0 + dy * t - dx * out];
  };
  const steps = Array.from({ length: LENS_STEPS }, (_, i) => i / LENS_STEPS);
  return [[...steps.map((t) => at(t, 1)), ...steps.map((t) => at(1 - t, -1))]];
}

/** How a shape is set down: its middle, its size, and what it is turned by, once mirrored where it is. */
type Setting = {
  at?: Spot;
  size?: number;
  turned?: number;
  mirrored?: boolean;
};

/** `shape`, drawn about the middle, set down so. */
export function set(
  shape: Shape,
  { at: [x, y] = [0, 0], size = 1, turned = 0, mirrored = false }: Setting,
): Shape {
  const [cos, sin] = [Math.cos(turned) * size, Math.sin(turned) * size];
  return shape.map((patch) =>
    patch.map(([along, up]): Spot => {
      const a = mirrored ? -along : along;
      return [x + a * cos - up * sin, y + a * sin + up * cos];
    }),
  );
}

/** What is left of `patch` where `over` is not negative, cut on the straight line where it is nothing. */
function cut(patch: Patch, over: (spot: Spot) => number): Patch {
  return patch.flatMap((spot, i) => {
    const next = patch[(i + 1) % patch.length] ?? spot;
    const [here, there] = [over(spot), over(next)];
    const kept: Spot[] = here >= 0 ? [spot] : [];
    if (here >= 0 === there >= 0) return kept;
    const t = here / (here - there);
    return [
      ...kept,
      [
        spot[0] + (next[0] - spot[0]) * t,
        spot[1] + (next[1] - spot[1]) * t,
      ] as const,
    ];
  });
}

/** A rule `wide` across just inside the edges of `half`. */
export const rule = ([along, up]: Spot, wide: number): Shape => [
  ...rect([-along, up - wide], [along, up]),
  ...rect([-along, -up], [along, wide - up]),
  ...rect([-along, -up], [wide - along, up]),
  ...rect([along - wide, -up], [along, up]),
];

/** The area of `patch`, negative where its corners run clockwise. */
export function areaOf(patch: Patch): number {
  let area = 0;
  for (const [i, [x, y]] of patch.entries()) {
    const [nextX, nextY] = patch[(i + 1) % patch.length] ?? [x, y];
    area += (x * nextY - nextX * y) / 2;
  }
  return area;
}

/** The least area worth pressing. */
const SPECK = 1e-5;

/** `shape` cut off at the edges of a field, its far corner given, every patch counter-clockwise. */
export const cropped = (shape: Shape, [along, up]: Spot): Shape =>
  shape
    .map((patch) => {
      const edges: ReadonlyArray<(spot: Spot) => number> = [
        ([x]) => along - x,
        ([x]) => along + x,
        ([, y]) => up - y,
        ([, y]) => up + y,
      ];
      let left = patch;
      for (const over of edges) left = cut(left, over);
      return areaOf(left) < 0 ? left.toReversed() : left;
    })
    .filter((patch) => areaOf(patch) > SPECK);
