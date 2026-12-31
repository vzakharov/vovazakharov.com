/**
 * The player: a body the controls move, in the cube and on the island, what it
 * can reach and do, and its hands before its eyes. Other players' bodies are
 * `happenings`; what the world lets them keep comes through `link`.
 */

export {
  type Abroad,
  abroad,
  asleepOn,
  awakeOn,
  canClimb,
  findsLadderGone,
  handsAbroad,
  refusedAt,
  roamingFree,
  steppingOut,
} from './abroad';
export {
  type Answered,
  askedOf,
  boxOut,
  canTake,
  type Cue,
  EYE_HEIGHT,
  type Holding,
  type Holed,
  type Input,
  isAsking,
  isBurning,
  isCarried,
  isReady,
  isSpread,
  isStanding,
  type MatchOrder,
  type Papered,
  plantedHoled,
  plantedHoledOf,
  plantedMaze,
  plantedSetting,
  plantedTraits,
  plantedWalls,
  type Player,
  type Said,
  standingAt,
  STILL,
  swingingOf,
  takenOf,
  type Told,
  WALK_STRIDE,
  type WithPushed,
} from './body';
export {
  type Controls,
  type Glow,
  glowOf,
  handsOf,
  handsPlaying,
  type HeldSheet,
  labelOf,
  labelWelcome,
  sheetOf,
} from './hands';
export {
  bindHold,
  bindInput,
  type HandlesHold,
  heldBy,
  type Press,
  type Pressing,
  tapOrHold,
} from './input';
export {
  type Aim,
  aimFor,
  aimOf,
  type Around,
  NONE_AROUND,
  play,
  type Pressed,
  type Priceable,
  targetOf,
} from './play';
export {
  INTRO_STAGE,
  isPastSill,
  onSill,
  outsideOf,
  poseWithin,
  type Shot,
  shotOf,
  shotWithin,
  whereOf,
} from './scene';
