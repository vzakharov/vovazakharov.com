import { plus, type Quad, type Vec3 } from '@/cube/entities/world';

import { spun } from './spin';

/** Where a point, or which way a direction, of one frame is in another. */
export type Mapping = (at: Vec3) => Vec3;

const ofFour = (
  [a, b, c, d]: Quad['corners'],
  mapping: Mapping,
): Quad['corners'] => [mapping(a), mapping(b), mapping(c), mapping(d)];

/** `quads` with their corners where `point` has them, facing as `direction` has it. */
export const carriedQuads = (
  quads: readonly Quad[],
  point: Mapping,
  direction: Mapping,
): Quad[] =>
  quads.map((quad) => {
    return {
      ...quad,
      corners: ofFour(quad.corners, point),
      normal: direction(quad.normal),
      ...(quad.normals && { normals: ofFour(quad.normals, direction) }),
    };
  });

/** The number of the slanted wall across the room's south-east corner; those across the others follow, clockwise. */
export const FIRST_SLANT = 4;

/** How long a slanted wall is, in room sides. */
export const SLANT_LONG = Math.SQRT1_2;

/** Where `along` a slanted wall across the south-east corner and `out` from it is, from its left end. */
const aslant = (along: number, y: number, out: number): Vec3 => [
  (-along - out) * Math.SQRT1_2,
  y,
  (along - out) * Math.SQRT1_2,
];

/**
 * The frame of a thing standing against the room's `wall`, 0 east and so on in
 * the world's step order, then the slanted ones by their corners, in the
 * room's: its own 0 across `start` room sides from the wall's left end as one
 * facing it sees it, its back `off` from the wall's line.
 */
export function againstWall(
  wall: number,
  start: number,
  off: number,
): { point: Mapping; direction: Mapping } {
  if (wall < FIRST_SLANT)
    return {
      point: ([x, y, z]) => spun(wall, 0.5)([1 - off - z, y, start + x]),
      direction: ([x, y, z]) => spun(wall, 0)([-z, y, x]),
    };
  const corner = wall - FIRST_SLANT;
  return {
    point: ([x, y, z]) =>
      spun(corner, 0.5)(plus([1, 0, 0.5], aslant(start + x, y, off + z))),
    direction: ([x, y, z]) => spun(corner, 0)(aslant(x, y, z)),
  };
}

/** A thing's own frame turned by `angle` about the upright. */
export const yawed = (angle: number): Mapping => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return ([x, y, z]) => [x * cos + z * sin, y, z * cos - x * sin];
};

/** `quads` turned by `angle` about their frame's upright, then moved `by`, in room sides. */
export function moved(quads: readonly Quad[], by: Vec3, angle = 0): Quad[] {
  const turn = yawed(angle);
  return carriedQuads(quads, (at) => plus(turn(at), by), turn);
}

/**
 * `quads` without the faces nobody can see: those lying on the floor, and,
 * of a thing `flush` to its wall, those of its back.
 */
export const unhidden = (quads: readonly Quad[], flush: boolean): Quad[] =>
  quads.filter(({ corners, normal }) => {
    const lies = (axis: 1 | 2) =>
      normal[axis] < -0.99 && corners.every((corner) => corner[axis] < 1e-9);
    return !(lies(1) || (flush && lies(2)));
  });
