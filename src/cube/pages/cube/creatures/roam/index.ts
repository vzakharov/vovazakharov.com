/**
 * Getting about any room of the maze: what stands in the way there, the way
 * round it, in and out by its walls, and that way in the time there is for it.
 * Where to and what for is each creature's own.
 */

export {
  cellMiddle,
  cellOf,
  CELLS,
  cleared,
  type Floor,
  offPillars,
} from './lib/floor';
export {
  type End,
  type Going,
  goingOver,
  routed,
  type Stepped,
  type Wanting,
} from './lib/goings';
export { groundIn } from './lib/ground';
export { type Elbowed, freePlace, reaching } from './lib/reach';
export { facingYaw, type Spot, spotBy, type Standing } from './lib/spots';
export {
  type Crossed,
  swingsOf,
  swung,
  type Threshold,
  thresholdOf,
  waysOut,
} from './lib/thresholds';
export { costOf, straightened, walkable } from './lib/ways';
