/** A line across a shape: how far down it is, and where on it the shape starts and ends. */
type Row = readonly [down: number, from: number, to: number];

/**
 * The toilet that stands for a restroom, on its door as on the map, seen from
 * its side: the cistern, and under it the bowl on its foot, each by the lines
 * across it from the top down, the edges between them straight. All of it is on
 * a square `side` a side, measured from the upper left.
 */
export const RESTROOM_SIGN: {
  side: number;
  parts: ReadonlyArray<readonly Row[]>;
} = {
  side: 16,
  parts: [
    [
      [1.8, 2.6, 6.2],
      [7.1, 2.6, 6.2],
    ],
    [
      [7.8, 2.6, 13.8],
      [9.2, 2.75, 13.55],
      [10.6, 3.3, 12.7],
      [11.7, 4.25, 11.35],
      [12.4, 5.25, 9.6],
      [14.6, 4.8, 10],
    ],
  ],
};
