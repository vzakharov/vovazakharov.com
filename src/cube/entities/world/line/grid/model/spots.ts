/** A place on the metro's floor, in rooms east and south of its first. */
export type Spot = readonly [x: number, y: number];

/** A corner of the floor's regions, by how many regions are west and north of it. */
export type Crossroads = readonly [i: number, j: number];

export const squaredBetween = ([ax, ay]: Spot, [bx, by]: Spot): number =>
  (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

/** Told by a square root, which every machine rounds alike, as `Math.hypot` is not. */
export const lengthBetween = (a: Spot, b: Spot): number =>
  Math.sqrt(squaredBetween(a, b));

/** The way of length 1 from one spot to another. */
export function wayBetween(a: Spot, b: Spot): Spot {
  const long = lengthBetween(a, b);
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
}
