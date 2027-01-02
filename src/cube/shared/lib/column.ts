/** The shape of a column, which its floor's look says, or its station's. */
export type Column = {
  /** From its middle to its side, in room sides. */
  halfWide: number;
  /** How many faces each quarter of it has round its middle; 0 for a square one. */
  quarterFaces: number;
  /** How much farther out it reaches under the ceiling, in room sides. */
  flares: number;
};
