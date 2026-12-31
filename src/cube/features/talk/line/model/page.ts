/**
 * What a bubble and all in it is drawn in: a page, whose unit is the width of a
 * body's head, `x` running right and `y` down.
 */
export type Spot = readonly [x: number, y: number];

/** What is drawn with a nib so many heads wide. */
export type WithNib = { strokeWide: number };

/** A line of ink through `points` of some space, or a dot where there is one of them. */
export type Inkline<P> = WithNib & {
  points: readonly P[];
  /** How much of what is under it the ink hides, 0 to 1. */
  hides: number;
};

/** Ink on the page. */
export type Stroke = Inkline<Spot>;
