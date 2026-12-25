import { plus, type Quad, type Vec3 } from '@/cube/entities/world';

import { spun } from './spin';

/** Something made of quads. */
export type WithQuads = { quads: Quad[] };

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

/**
 * The frame of a thing standing against the room's wall on `side`, 0 east and
 * so on in the world's step order, in the room's: its own 0 across `start`
 * room sides from the wall's left end as one facing it sees it, its back
 * `off` from the wall's line.
 */
export const againstWall = (
  side: number,
  start: number,
  off: number,
): { point: Mapping; direction: Mapping } => ({
  point: ([x, y, z]) => spun(side, 0.5)([1 - off - z, y, start + x]),
  direction: ([x, y, z]) => spun(side, 0)([-z, y, x]),
});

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
