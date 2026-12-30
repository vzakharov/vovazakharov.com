/**
 * What a bubble and all in it is drawn in: a page, whose unit is the width of a
 * body's head, `x` running right and `y` down.
 */
export type Spot = readonly [x: number, y: number];

/** A line of ink through `points`, or a dot where there is one of them. */
export type Stroke = {
  points: readonly Spot[];
  thick: number;
  /** How much of what is under it the ink hides, 0 to 1. */
  dark: number;
};
