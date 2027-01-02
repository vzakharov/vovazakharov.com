/** A place on the metro's floor, in rooms east and south of its first. */
export type Spot = readonly [x: number, y: number];

/** A corner of the floor's regions, by how many regions are west and north of it. */
export type Crossroads = readonly [i: number, j: number];

export const isSameSpot = (a: Spot, b: Spot): boolean =>
  a[0] === b[0] && a[1] === b[1];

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

/** A straight stretch, by its two ends. */
type Stretch = readonly [Spot, Spot];

/** How far `spot` is from the nearest place on a stretch, squared. */
function squaredFrom(spot: Spot, [from, to]: Stretch): number {
  const [east, south] = [to[0] - from[0], to[1] - from[1]];
  const along =
    ((spot[0] - from[0]) * east + (spot[1] - from[1]) * south) /
    (squaredBetween(from, to) || 1);
  const on = Math.min(Math.max(along, 0), 1);
  return squaredBetween(spot, [from[0] + east * on, from[1] + south * on]);
}

/** How far apart two stretches that do not cross are where they are nearest. */
export const stretchesApart = (one: Stretch, other: Stretch): number =>
  Math.sqrt(
    Math.min(
      ...one.map((end) => squaredFrom(end, other)),
      ...other.map((end) => squaredFrom(end, one)),
    ),
  );
