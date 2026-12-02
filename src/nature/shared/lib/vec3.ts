/** A point or a direction in the world: metres east, up and south. */
export type Vec3 = readonly [number, number, number];

export const dot3 = (a: Vec3, b: Vec3): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
