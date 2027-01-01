/**
 * Getting about any room of the maze: the way round whatever `decor` stands
 * there, in and out by its walls, in the time there is for it. Where to and
 * what for is each creature's own.
 */

export {
  type End,
  type Going,
  goingOver,
  routed,
  standingStill,
  type Stepped,
  type Wanting,
} from './lib/goings';
export {
  type AtSpot,
  facingYaw,
  gapBetween,
  movedBy,
  outFromWall,
  outsideStall,
  type Spot,
  spotBy,
  type Standing,
} from './lib/spots';
export { steppingBy } from './lib/steps';
export {
  type Crossed,
  mountedAs,
  swingsOf,
  swung,
  type Threshold,
  thresholdOf,
  waysOut,
} from './lib/thresholds';
export {
  CELLS_ABOUT,
  costOf,
  reachedIn,
  straightened,
  walkable,
  wayOver,
} from './lib/ways';
