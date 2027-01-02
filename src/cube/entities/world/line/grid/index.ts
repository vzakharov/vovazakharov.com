/**
 * The plane the metro's lines are laid on: a town's lattice of corners and
 * borders, and places on the floor in rooms. Which borders carry a line is
 * `network`'s.
 */

export {
  type Border,
  borderBetween,
  borderBy,
  borderFrom,
  type Corner,
  cornerAt,
  CORNERS_ACROSS,
  EAST,
  isInTown,
  LATTICE_WAYS,
  NORTH,
  placeOfCorner,
  SOUTH,
  TOWN,
  type Way,
  WAY_BACK,
  WAY_STRIDE,
  WEST,
} from './model/lattice';
export {
  type Crossroads,
  isSameSpot,
  lengthBetween,
  type Spot,
  squaredBetween,
  stretchesApart,
  wayBetween,
} from './model/spots';
