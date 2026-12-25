import type { Quad, Vec3 } from '@/cube/entities/world';

/** Where a point, or which way a direction, of one frame is in another. */
export type Mapping = (at: Vec3) => Vec3;

/** `quads` with their corners where `point` has them, facing as `direction` has it. */
export const carriedQuads = (
  quads: readonly Quad[],
  point: Mapping,
  direction: Mapping,
): Quad[] =>
  quads.map((quad) => {
    const [a, b, c, d] = quad.corners;
    return {
      ...quad,
      corners: [point(a), point(b), point(c), point(d)],
      normal: direction(quad.normal),
    };
  });

/** A thing's own frame turned by `angle` about the upright. */
export const yawed = (angle: number): Mapping => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return ([x, y, z]) => [x * cos + z * sin, y, z * cos - x * sin];
};
