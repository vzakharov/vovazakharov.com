/**
 * The corners and borders of a town: the regions' borders make a lattice, a
 * corner wherever four of them meet.
 */

/** How many regions a side of a town is. */
export const TOWN = 16;
/** How many corners a side of a town has, both its ends among them. */
export const CORNERS_ACROSS = TOWN + 1;

/** A corner of a town's own, counted row by row from its north-west one. */
export type Corner = number;
export const cornerAt = (x: number, y: number): Corner =>
  y * CORNERS_ACROSS + x;
export const placeOfCorner = (corner: Corner): readonly [number, number] => [
  corner % CORNERS_ACROSS,
  Math.floor(corner / CORNERS_ACROSS),
];

/** The steps to the next corner east, south, west and north. */
export const WAY_STEP = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
export const LATTICE_WAYS = [0, 1, 2, 3] as const;
export type Way = (typeof LATTICE_WAYS)[number];
export const [EAST, SOUTH, WEST, NORTH] = LATTICE_WAYS;
/** The same as corners. */
export const WAY_STRIDE = [1, CORNERS_ACROSS, -1, -CORNERS_ACROSS] as const;
export const WAY_BACK = { 0: WEST, 1: NORTH, 2: EAST, 3: SOUTH } as const;

/**
 * A border of a region, as one number: the one that goes east of its corner,
 * or, one more, the one that goes south of it.
 */
export type Border = number;
export const borderFrom = (corner: Corner, isUpright: boolean): Border =>
  2 * corner + (isUpright ? 1 : 0);

export const borderBy = (corner: Corner, way: Way): Border => {
  const from =
    way === WEST || way === NORTH ? corner + WAY_STRIDE[way] : corner;
  return borderFrom(from, way === SOUTH || way === NORTH);
};

/** The border between two corners side by side. */
export const borderBetween = (a: Corner, b: Corner): Border =>
  borderFrom(Math.min(a, b), Math.abs(a - b) !== 1);

/** Whether a corner is off the town's sides. */
export const isInTown = (corner: Corner): boolean => {
  const [x, y] = placeOfCorner(corner);
  return x > 0 && y > 0 && x < TOWN && y < TOWN;
};
