/**
 * Getting about any room of the maze: what stands in the way there, the way
 * round it, in and out by its walls, and that way in the time there is for it.
 * Where to and what for is each creature's own.
 */

export { type Floor } from './lib/floor';
export {
  type End,
  type Going,
  goingOver,
  routed,
  type Stepped,
} from './lib/goings';
export { groundIn } from './lib/ground';
export { type Elbowed, freePlace, reaching } from './lib/reach';
export { facingYaw, type Spot, spotBy, type Standing } from './lib/spots';
export {
  swingsOf,
  swung,
  type Threshold,
  thresholdOf,
  waysOut,
} from './lib/thresholds';
