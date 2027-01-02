/**
 * What every kind of carriage is built on. One is built by halves, from its
 * middle to an end, and the other half is the same turned about: with a cab at
 * that end or without.
 */
import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { COACH, cross, minus, unit, type Vec3 } from '@/cube/entities/world';

import {
  type Coat,
  crate,
  flatPlate,
  inPairs,
  type Plate,
  plate,
} from './plates';
import type { Skin } from './sheet';

/** Half a carriage's width, its floor and its roof, in metres. */
export const SIDE_AT = COACH.half * ROOM_METRES;
export const FLOOR_AT = COACH.floor * ROOM_METRES;
export const ROOF_AT = COACH.roof * ROOM_METRES;

/** Where a carriage's skin ends and where its nose does, from its middle. */
export const NOSE_AT = (COACH.long / 2) * ROOM_METRES;
export const END_AT = NOSE_AT - 0.05;

/** Where its doorways are. */
export const DOORS_AT = COACH.doorway * ROOM_METRES;
/** How high a doorway comes. */
export const LINTEL = FLOOR_AT + COACH.doorHigh * ROOM_METRES;

/** How low its skin comes. */
export const SKIRT = -0.28;

/** How thick its walls are. */
export const WALL_THICK = 0.05;

/** Its two sides, as 1 to the right and -1 to the left. */
export const LEFT_RIGHT = [1, -1] as const;
export type Side = (typeof LEFT_RIGHT)[number];

/** The skin of one of its sides: `u` ahead, `v` up. */
export const sideSkin =
  (side: Side): Skin =>
  (u, v, out) => [u, v, side * (SIDE_AT + out)];

/**
 * The same of one whose face is rounded into its sides by a radius of `bend`:
 * past where its side ends `u` goes on round the corner and in along its face.
 */
export const roundedSkin =
  (side: Side, bend: number): Skin =>
  (u, v, out) => {
    const past = u - (NOSE_AT - bend);
    if (past <= 0) return [u, v, side * (SIDE_AT + out)];
    const turn = Math.min(past / bend, Math.PI / 2);
    const inward = Math.max(past - (bend * Math.PI) / 2, 0);
    const reach = Math.max(bend + out, 0.005);
    return [
      NOSE_AT - bend + reach * Math.sin(turn),
      v,
      side * (SIDE_AT - bend + reach * Math.cos(turn) - inward),
    ];
  };

/** Where such a one is folded, the last where its face begins. */
export const foldsOf = (bend: number, steps = 6): number[] =>
  Array.from(
    { length: steps + 1 },
    (_, nth) => NOSE_AT - bend + bend * (Math.PI / 2) * (nth / steps),
  );

/** A wall across it at `x`, seen from ahead: `u` to the right, `v` up. */
export const acrossAt =
  (x: number): Skin =>
  (u, v, out) => [x + out, v, u];

/** A box of it on one of its sides, `from` and `to` in metres ahead, up and out of its middle. */
export const crateBeside = (
  side: Side,
  coat: Coat,
  [x0, y0, z0]: Vec3,
  [x1, y1, z1]: Vec3,
): Plate[] => crate(coat, [x0, y0, side * z0], [x1, y1, side * z1]);

/** A line across it, from its left side over to its right: up and to the right. */
export type Line = ReadonlyArray<readonly [y: number, z: number]>;

/** A roof's line, `power` its squareness: 2 is round. */
export const roofArch = (
  half: number,
  spring: number,
  top: number,
  power: number,
  steps = 20,
): Line =>
  Array.from({ length: steps + 1 }, (_, nth) => {
    const turn = Math.PI * (1 - nth / steps);
    const [across, up] = [Math.cos(turn), Math.sin(turn)];
    return [
      spring + (top - spring) * Math.abs(up) ** (2 / power),
      half * Math.sign(across) * Math.abs(across) ** (2 / power),
    ];
  });

/** `line` with what is past `half` of the middle left out, lowered by `by`. */
export const withinLine = (line: Line, half: number, by: number): Line =>
  line.filter(([, z]) => Math.abs(z) <= half).map(([y, z]) => [y - by, z]);

/** What a roof's line sweeps from one end to the other, seen from over it or, `isLining`, from under it. */
export function swept(
  coat: Coat,
  line: Line,
  [back, front]: readonly [number, number],
  isLining = false,
): Plate[] {
  const ways = line.map((here, nth): Vec3 => {
    const [before, after] = [line[nth - 1] ?? here, line[nth + 1] ?? here];
    const way = isLining ? -1 : 1;
    const [dy, dz] = [after[0] - before[0], after[1] - before[1]];
    return unit([0, dz * way, -dy * way]);
  });
  return inPairs(line).flatMap(([a, b], nth) => {
    const [na, nb] = [ways[nth], ways[nth + 1]];
    if (na === undefined || nb === undefined) return [];
    return [
      plate(
        coat,
        [
          [back, ...a],
          [front, ...a],
          [front, ...b],
          [back, ...b],
        ],
        [na, na, nb, nb],
      ),
    ];
  });
}

/** What closes the end of a roof at `x` down to `spring`, facing ahead or, by `way`, back. */
export const capped = (
  coat: Coat,
  line: Line,
  spring: number,
  x: number,
  way: 1 | -1 = 1,
): Plate[] =>
  inPairs(line).map(([[ya, za], [yb, zb]]) =>
    flatPlate(
      coat,
      [
        [x, spring, za],
        [x, ya, za],
        [x, yb, zb],
        [x, spring, zb],
      ],
      [way, 0, 0],
    ),
  );

/** What is stretched over `rings` of as many points each, every one farther ahead than the last, its points from left to right. */
export function lofted(
  coat: Coat,
  rings: ReadonlyArray<readonly Vec3[]>,
): Plate[] {
  const middle: Vec3 = [0, 0, 0];
  const normalAt = (row: number, nth: number): Vec3 => {
    const ring = rings[row] ?? [];
    const here = ring[nth] ?? middle;
    const [left, right] = [ring[nth - 1] ?? here, ring[nth + 1] ?? here];
    const [back, front] = [
      rings[row - 1]?.[nth] ?? here,
      rings[row + 1]?.[nth] ?? here,
    ];
    return unit(cross(minus(right, left), minus(front, back)));
  };
  return inPairs(rings).flatMap(([low, high], row) =>
    inPairs(low).flatMap(([a, b], nth) => {
      const [d, c] = [high[nth], high[nth + 1]];
      if (c === undefined || d === undefined) return [];
      return [
        plate(
          coat,
          [a, b, c, d],
          [
            normalAt(row, nth),
            normalAt(row, nth + 1),
            normalAt(row + 1, nth + 1),
            normalAt(row + 1, nth),
          ],
        ),
      ];
    }),
  );
}

/** What a polygon across it at `y` is made of, between `right` and `left` of the same points ahead, facing up or down. */
export const decked = (
  coat: Coat,
  points: ReadonlyArray<readonly [x: number, z: number]>,
  y: number,
  way: 1 | -1,
): Plate[] =>
  inPairs(points).flatMap(([[xa, za], [xb, zb]]) =>
    Math.abs(xa - xb) + Math.abs(za - zb) < 1e-6
      ? []
      : [
          flatPlate(
            coat,
            [
              [xa, y, za],
              [xb, y, zb],
              [xb, y, -zb],
              [xa, y, -za],
            ],
            [0, way, 0],
          ),
        ],
  );
