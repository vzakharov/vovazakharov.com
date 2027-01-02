/**
 * The player's body and all it does indoors from frame to frame: walking,
 * opening doors, taking things, striking matches. What a press comes to is
 * `play`'s; how the hands look at it is `hands`'.
 */

export { ARM_REACH, bearing, canTouch, footAt } from './model/arm';
export { radiusAt } from './model/body';
export {
  CLIMB_TIME,
  climbAhead,
  climbing,
  handsUpAt,
  LEAN_TIME,
} from './model/climb';
export { type Cue, type Cued, NO_CUES } from './model/cue';
export {
  ajarOf,
  carriedThrough,
  caughtAt,
  doorAfter,
  doorsFaced,
  doorwayAt,
  isCarried,
  type OpenDoor,
  pressedOpen,
  stillHeld,
  swingingOf,
  type Ways,
  type WithPushed,
} from './model/door';
export { LOOKED_OVER_BY } from './model/drawer';
export { rise } from './model/ease';
export {
  type Found,
  foundAfter,
  foundOf,
  isSpread,
  reachedFor,
  type WithFound,
} from './model/found';
export { plantedHoled, plantedHoledOf } from './model/holed';
export { lighting, putTo } from './model/lighting';
export { gazeOf, glimpse, type Look, spanOf } from './model/look';
export {
  boxOut,
  type Burnt,
  canLight,
  flickOf,
  type InHand,
  isBurning,
  isReady,
  isUnstruck,
  matchAfter,
  strokeOf,
  type WithMatch,
} from './model/match';
export { pinning, pinTo } from './model/pinning';
export {
  type Acting,
  askedOf,
  type Climbing,
  type Dropping,
  type Holed,
  isStanding,
  noWalk,
  type Player,
  standingAt,
  type Station,
  type Striding,
  takenOf,
  type Taking,
} from './model/player';
export { canPress } from './model/press';
export { outOf } from './model/putting';
export {
  heldBack,
  isSliding,
  lurchAt,
  raised,
  slipAt,
  slipsAfter,
  sunk,
} from './model/slip';
export {
  type Answered,
  type Holding,
  type Input,
  type MatchOrder,
  type Papered,
  type Said,
  type Spread,
  step,
  STILL,
  strideOf,
  stridesIn,
  type Told,
  type Touched,
  turned,
  WALK_STRIDE,
  type WithSheet,
} from './model/step';
export {
  canTake,
  graspOf,
  isAsking,
  isInSight,
  reachFor,
  taking,
} from './model/take';
export {
  type Flight,
  flightOf,
  letGoOf,
  SMOKE_HANGS,
  type Thrown,
  thrownAfter,
  type WithThrown,
} from './model/thrown';
export { headTipOf } from './model/tipped';
export { type View, viewOf } from './model/view';
export { upToView, type Viewing } from './model/viewing';
export {
  plantedMaze,
  plantedPace,
  plantedSetting,
  plantedTraits,
  plantedWalls,
} from './model/walls';
export { EYE_HEIGHT, RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
