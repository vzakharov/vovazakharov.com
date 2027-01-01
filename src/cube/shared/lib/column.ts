/** A column, as all its floor's look says of its shape. */
export type Column = {
  /** From its middle to its side, in room sides. */
  halfWide: number;
  /** How many faces each quarter of it has round its middle; 0 for a square one. */
  quarterFaces: number;
  /** How much farther out it reaches under the ceiling, in room sides. */
  flares: number;
};
