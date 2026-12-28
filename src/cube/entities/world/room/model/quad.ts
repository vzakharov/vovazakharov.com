import {
  cross3,
  dot3,
  moved,
  scaled,
  unit3,
  type Vec3,
} from '@/gpu/shared/view';

import type { Surface } from '@/cube/shared/lib/surface';

import type { InRoomOf, Room } from './room';

type Four<T> = readonly [T, T, T, T];

/**
 * One flat face, its corners counter-clockwise seen from the side `normal`
 * points to, and the room it faces into, whose light falls on it. A face that
 * is a patch of a curved surface carries that surface's normal at each corner
 * in `normals`, and is lit as the curve. One that shows a part of a picture has
 * in `printed` where on it each corner is, 0 to 1 from its left edge and down
 * from its top; the whole of it lies across any other, the first corner at the
 * bottom left. One of a room whose floor reaches into the square of another,
 * past a slanted wall, has in `square` the room whose square it is in.
 */
export type Facet = InRoomOf & {
  corners: Four<Vec3>;
  normal: Vec3;
  normals?: Four<Vec3>;
  printed?: Four<readonly [across: number, down: number]>;
  square?: Room;
};

/** What a face is made of: `surface`, tinted `paint` (`0xRRGGBB`) where that takes a tint. */
export type Stuff = { surface: Surface; paint?: number };

/** A facet and what it is made of. */
export type Quad = Facet & Stuff;

/** Something made of quads. */
export type WithQuads = { quads: Quad[] };

export const UP: Vec3 = [0, 1, 0];

export const plus = (a: Vec3, b: Vec3): Vec3 => moved(a, b);

export const minus = (a: Vec3, b: Vec3): Vec3 => moved(a, b, -1);

/** The point `share` of the way from `a` to `b`. */
export const blended = (a: Vec3, b: Vec3, share: number): Vec3 =>
  plus(a, scaled(minus(b, a), share));

/** The way of length 1 square to `to`, itself of length 1, that is nearest `way`. */
export const squared = (way: Vec3, to: Vec3): Vec3 =>
  unit3(minus(way, scaled(to, dot3(way, to))));

/** The direction `yaw` looks along, level and of length 1. */
export const forward = (yaw: number): Vec3 => [Math.cos(yaw), 0, Math.sin(yaw)];

/** The parallelogram from `corner` along `a`, then `b`, facing `a × b`. */
export function facet(corner: Vec3, a: Vec3, b: Vec3, room: Room): Facet {
  return {
    corners: [
      corner,
      plus(corner, a),
      plus(plus(corner, a), b),
      plus(corner, b),
    ],
    normal: unit3(cross3(a, b)),
    room,
  };
}

/** `facet`'s parallelogram as `surface`. */
export const face = (
  corner: Vec3,
  a: Vec3,
  b: Vec3,
  room: Room,
  surface: Surface,
  paint?: number,
): Quad => ({
  ...facet(corner, a, b, room),
  surface,
  ...(paint === undefined ? {} : { paint }),
});

/**
 * The six outward faces of the box from `corner` along `p`, `q` and `r`, which
 * must be right-handed (`(p × q) · r > 0`) for the faces to point out.
 */
export function box(
  corner: Vec3,
  [p, q, r]: readonly [Vec3, Vec3, Vec3],
  room: Room,
  surface: Surface,
  paint?: number,
): Quad[] {
  const side = (from: Vec3, a: Vec3, b: Vec3) =>
    face(from, a, b, room, surface, paint);
  return [
    side(corner, q, p),
    side(plus(corner, r), p, q),
    side(corner, r, q),
    side(plus(corner, p), q, r),
    side(corner, p, r),
    side(plus(corner, q), r, p),
  ];
}
