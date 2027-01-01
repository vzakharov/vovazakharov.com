/** A place on the metro's floor, in rooms east and south of its first. */
export type Spot = readonly [x: number, y: number];

export const squaredBetween = ([ax, ay]: Spot, [bx, by]: Spot): number =>
  (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

/** Told by a square root, which every machine rounds alike, as `Math.hypot` is not. */
export const lengthBetween = (a: Spot, b: Spot): number =>
  Math.sqrt(squaredBetween(a, b));
