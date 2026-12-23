/** A place on a label, from its middle in half its height: along the box, and up the print. */
export type Spot = readonly [along: number, up: number];

/** A flat, convex patch of print, its corners counter-clockwise. */
export type Patch = readonly Spot[];

/** One ink pressed on a label, over all that was pressed before it. */
export type Pass = { paint: number; patches: readonly Patch[] };

/** A matchbox's label: its passes in order, and the paper they and the box are of. */
export type Label = { paper: number; passes: readonly Pass[] };

/** How many times as long as it is high a label is. */
export const LABEL_LONG = 1.72;
