import { type Sides, sidesBy } from '@/cube/shared/lib/sides';

import { type Corner, turnedCorner } from '../../wall';
import { squareWalls, type WallsIn } from './setting';

/** `sides` with the one numbered `gone` false. */
export const without = (sides: Sides, gone: Corner): Sides =>
  sidesBy((side) => sides[side] && side !== gone);

/** The walls of a room closed on the sides `closed`, with a slanted one across `corner`, which lies between two of them. */
export const slantedWalls = (closed: Sides, corner: Corner): WallsIn => ({
  ...squareWalls(closed),
  halves: [without(closed, turnedCorner(corner, 1)), without(closed, corner)],
  cuts: sidesBy((one) => one === corner),
});
